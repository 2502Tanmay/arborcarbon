"""End-to-end tests: starts the real AI service, a mock PlantNet, and the real backend, then drives the REST API."""
import base64, io, json, os, shutil, subprocess, sys, tempfile, threading, time, unittest, urllib.request, urllib.error, zipfile
from http.server import BaseHTTPRequestHandler, HTTPServer
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT, AIPORT, MOCK = 18080, 18001, 18099
BASE = f"http://127.0.0.1:{PORT}"

class MockPlantNet(BaseHTTPRequestHandler):
    seen = {}
    def log_message(self, *a): pass
    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        MockPlantNet.seen = {"has_key": b"api-key=test" in self.path.encode() or "api-key=test" in self.path, "organs": body.count(b'name="organs"'), "images": body.count(b'name="images"')}
        out = json.dumps({"version": "mock-1", "results": [
            {"score": 0.94, "species": {"scientificNameWithoutAuthor": "Azadirachta indica", "commonNames": ["Neem"], "family": {"scientificNameWithoutAuthor": "Meliaceae"}}},
            {"score": 0.03, "species": {"scientificNameWithoutAuthor": "Melia azedarach", "commonNames": ["Bakain"], "family": {"scientificNameWithoutAuthor": "Meliaceae"}}}]}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(out)

def req(method, path, body=None, token=None, raw=False):
    r = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                               headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(r) as resp: d = resp.read(); return resp.status, (d if raw else json.loads(d))
    except urllib.error.HTTPError as e:
        d = e.read(); return e.code, (d if raw else json.loads(d))

def jpeg(sharp=True):
    import cv2, numpy as np
    rng = np.random.default_rng(1); img = rng.integers(0, 255, (720, 960, 3), dtype=np.uint8) if sharp else np.full((720, 960, 3), 120, np.uint8)
    return base64.b64encode(cv2.imencode(".jpg", img)[1].tobytes()).decode()

class E2E(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(); cls.procs = []
        cls.mock = HTTPServer(("127.0.0.1", MOCK), MockPlantNet); threading.Thread(target=cls.mock.serve_forever, daemon=True).start()
        env = {**os.environ, "UTC_DATA_DIR": cls.tmp, "AI_PORT": str(AIPORT), "PORT": str(PORT), "AI_SERVICE_URL": f"http://127.0.0.1:{AIPORT}",
               "PLANTNET_API_KEY": "test", "PLANTNET_URL": f"http://127.0.0.1:{MOCK}/v2/identify/all"}
        cls.env = env
        cls.procs.append(subprocess.Popen([sys.executable, os.path.join(ROOT, "ai-service-python", "server.py")], env=env))
        cls.procs.append(subprocess.Popen([sys.executable, os.path.join(ROOT, "backend", "server.py")], env=env))
        for _ in range(60):
            try: urllib.request.urlopen(BASE + "/api/health"); urllib.request.urlopen(f"http://127.0.0.1:{AIPORT}/health"); break
            except Exception: time.sleep(0.2)
        s, d = req("POST", "/api/auth/login", {"email": "admin@utc.local", "password": "Admin@123"}); cls.admin = d["token"]
        _, o1 = req("POST", "/api/organizations", {"name": "Org One", "city": "Pune"}, cls.admin); _, o2 = req("POST", "/api/organizations", {"name": "Org Two"}, cls.admin)
        cls.o1, cls.o2 = o1["id"], o2["id"]
        def mk(role, org, email): req("POST", "/api/users", {"full_name": email, "email": email, "password": "Passw0rd!", "role": role, "organization_id": org}, cls.admin); return req("POST", "/api/auth/login", {"email": email, "password": "Passw0rd!"})[1]
        cls.mgr = mk("ORG_MANAGER", cls.o1, "m1@x.io"); cls.sur = mk("SURVEYOR", cls.o1, "s1@x.io"); cls.sur2 = mk("SURVEYOR", cls.o1, "s2@x.io")
        cls.view = mk("VIEWER", cls.o1, "v1@x.io"); cls.mgr2 = mk("ORG_MANAGER", cls.o2, "m2@x.io")
        _, p = req("POST", "/api/projects", {"name": "Metro", "target_tree_count": 10, "city": "Pune"}, cls.mgr["token"]); cls.pid = p["id"]
        req("POST", f"/api/projects/{cls.pid}/surveyors", {"surveyor_id": cls.sur["user"]["id"]}, cls.mgr["token"])
        _, sp = req("GET", "/api/species", token=cls.admin); cls.neem = next(x for x in sp if x["common_name"] == "Neem")["id"]

    @classmethod
    def tearDownClass(cls):
        for p in cls.procs: p.terminate(); p.wait()
        cls.mock.shutdown(); shutil.rmtree(cls.tmp, ignore_errors=True)

    def tree_body(self, **kw):
        b = {"project_id": self.pid, "city": "Pune", "area": "Shivajinagar", "species_id": self.neem, "species_source": "MANUAL", "latitude": 18.52, "longitude": 73.85,
             "measurement": {"height_m": 16.4, "girth_cm": 125, "canopy_width_m": 9.2},
             "health": {"leaf_condition": "GOOD", "branch_condition": "GOOD", "trunk_condition": "FAIR", "overall_condition": "HEALTHY"}, "submit": True}
        b.update(kw); return b

    # ---- auth & roles
    def test_01_auth(self):
        self.assertEqual(req("POST", "/api/auth/login", {"email": "admin@utc.local", "password": "bad"})[0], 401)
        self.assertEqual(req("GET", "/api/trees")[0], 401)
        self.assertEqual(req("GET", "/api/trees", token="garbage")[0], 401)
        self.assertEqual(req("GET", "/api/auth/me", token=self.sur["token"])[1]["role"], "SURVEYOR")
        s, d = req("POST", "/api/auth/register", {"full_name": "New", "email": "n@x.io", "password": "longenough", "organization_id": self.o1}); self.assertEqual((s, d["role"]), (201, "VIEWER"))
        self.assertEqual(req("POST", "/api/auth/register", {"full_name": "N", "email": "n@x.io", "password": "longenough", "organization_id": self.o1})[0], 409)
        self.assertEqual(req("POST", "/api/auth/register", {"full_name": "N", "email": "z@x.io", "password": "short", "organization_id": self.o1})[0], 400)

    def test_02_role_permissions(self):
        self.assertEqual(req("POST", "/api/organizations", {"name": "X"}, self.mgr["token"])[0], 403)
        self.assertEqual(req("POST", "/api/projects", {"name": "P"}, self.sur["token"])[0], 403)
        self.assertEqual(req("POST", "/api/trees", self.tree_body(), self.view["token"])[0], 403)
        self.assertEqual(req("GET", "/api/users", token=self.sur["token"])[0], 403)
        self.assertEqual(req("GET", "/api/audit", token=self.mgr["token"])[0], 403)
        self.assertEqual(req("POST", "/api/users", {"full_name": "a", "email": "adm@x.io", "password": "Passw0rd!", "role": "ADMIN"}, self.mgr["token"])[0], 403)
        self.assertEqual(req("PUT", "/api/settings", {"root_shoot": .3, "carbon_fraction": .47}, self.mgr["token"])[0], 403)

    # ---- tree lifecycle + carbon
    def test_03_tree_lifecycle_and_carbon(self):
        s, t = req("POST", "/api/trees", self.tree_body(), self.sur["token"]); self.assertEqual(s, 201, t); tid = t["id"]
        self.assertTrue(t["tree_code"].startswith("UTC-")); self.assertEqual(t["status"], "SUBMITTED")
        _, d = req("GET", f"/api/trees/{tid}", token=self.sur["token"])
        self.assertAlmostEqual(d["dbh_cm"], 39.79, places=2); self.assertEqual(d["data_quality"], "MEDIUM")
        sys.path.insert(0, os.path.join(ROOT, "ai-service-python")); from app.allometry import estimate_carbon
        exp = estimate_carbon(39.79, 16.4, 0.69, 1.2); self.assertAlmostEqual(d["carbon_kg"], exp.carbon_kg, delta=0.5)   # reproducible
        self.assertEqual(req("GET", f"/api/trees/{tid}", token=self.view["token"])[0], 404)       # viewers see approved only
        self.assertEqual(req("POST", f"/api/trees/{tid}/review", {"decision": "APPROVE"}, self.sur["token"])[0], 403)
        self.assertEqual(req("POST", f"/api/trees/{tid}/review", {"decision": "REJECT"}, self.mgr["token"])[0], 400)  # needs comment
        self.assertEqual(req("POST", f"/api/trees/{tid}/review", {"decision": "APPROVE"}, self.mgr2["token"])[0], 404)  # other org
        self.assertEqual(req("POST", f"/api/trees/{tid}/review", {"decision": "APPROVE"}, self.mgr["token"])[0], 200)
        _, d = req("GET", f"/api/trees/{tid}", token=self.view["token"])
        self.assertEqual((d["status"], d["data_quality"], d["meas_source"]), ("APPROVED", "HIGH", "VERIFIED"))
        self.assertEqual(len(d["carbon_history"]), 2)
        self.assertEqual(req("PUT", f"/api/trees/{tid}", self.tree_body(), self.sur["token"])[0], 403)   # surveyor cannot edit approved
        self.assertEqual(req("DELETE", f"/api/trees/{tid}", token=self.sur["token"])[0], 403)
        # new assessment by surveyor sends it back for approval
        s, a = req("POST", f"/api/trees/{tid}/assessments", {"health": {"leaf_condition": "POOR", "branch_condition": "FAIR", "trunk_condition": "FAIR", "pest_damage": True, "overall_condition": "UNHEALTHY"}}, self.sur["token"])
        self.assertEqual((s, a["status"]), (201, "SUBMITTED"))
        self.assertEqual(len(req("GET", f"/api/trees/{tid}", token=self.mgr["token"])[1]["health_history"]), 2)

    def test_04_validation_and_drafts(self):
        for bad in ({"measurement": {"height_m": -3, "girth_cm": 100}}, {"measurement": {"height_m": 10}}, {"latitude": 95}, {"project_id": 99999}):
            b = self.tree_body(**bad); self.assertEqual(req("POST", "/api/trees", b, self.sur["token"])[0], 400 if "project_id" not in bad else 404, bad)
        s, t = req("POST", "/api/trees", {"project_id": self.pid, "city": "Pune"}, self.sur["token"]); self.assertEqual((s, t["status"]), (201, "DRAFT"))
        self.assertEqual(req("POST", f"/api/trees/{t['id']}/submit", token=self.sur["token"])[0], 400)  # incomplete
        self.assertEqual(req("PUT", f"/api/trees/{t['id']}", self.tree_body(), self.sur["token"])[0], 200)
        self.assertEqual(req("GET", f"/api/trees/{t['id']}", token=self.sur["token"])[1]["status"], "SUBMITTED")
        s, d = req("POST", "/api/trees", {"project_id": self.pid}, self.sur2["token"]); self.assertEqual(s, 403)  # unassigned surveyor
        s, t = req("POST", "/api/trees", {"project_id": self.pid}, self.sur["token"])
        self.assertEqual(req("DELETE", f"/api/trees/{t['id']}", token=self.sur["token"])[0], 200)       # own draft deletable
        self.assertEqual(req("GET", f"/api/trees/{t['id']}", token=self.sur["token"])[0], 404)

    def test_05_org_isolation(self):
        s, t = req("POST", "/api/trees", self.tree_body(), self.sur["token"]); tid = t["id"]
        self.assertEqual(req("GET", f"/api/trees/{tid}", token=self.mgr2["token"])[0], 404)
        self.assertEqual(req("DELETE", f"/api/trees/{tid}", token=self.mgr2["token"])[0], 404)
        self.assertEqual(req("GET", f"/api/projects/{self.pid}", token=self.mgr2["token"])[0], 404)
        self.assertEqual(req("PUT", f"/api/projects/{self.pid}", {"name": "hack"}, self.mgr2["token"])[0], 404)
        self.assertEqual(req("POST", "/api/trees", self.tree_body(), self.mgr2["token"])[0], 404)
        self.assertEqual(req("GET", "/api/trees", token=self.mgr2["token"])[1]["total"], 0)
        self.assertEqual(req("GET", "/api/gis/trees", token=self.mgr2["token"])[1]["features"], [])
        self.assertEqual(req("GET", "/api/dashboard", token=self.mgr2["token"])[1]["kpis"]["total_trees"], 0)
        self.assertEqual(len(req("GET", "/api/users", token=self.mgr2["token"])[1]), 1)
        self.assertEqual(len(req("GET", "/api/projects", token=self.mgr2["token"])[1]), 0)
        self.assertEqual(req("GET", "/api/images/1/file", token=self.mgr2["token"])[0], 404)

    # ---- images
    def test_06_images(self):
        s, t = req("POST", "/api/trees", self.tree_body(), self.sur["token"]); tid = t["id"]
        s, i = req("POST", f"/api/trees/{tid}/images", {"image_type": "FULL_TREE", "data_base64": jpeg()}, self.sur["token"]); self.assertEqual(s, 201, i)
        self.assertEqual(i["quality_status"], "PASSED")
        s, i2 = req("POST", f"/api/trees/{tid}/images", {"image_type": "TRUNK_BARK", "data_base64": jpeg(False)}, self.sur["token"]); self.assertEqual(i2["quality_status"], "FAILED")
        s, raw = req("GET", f"/api/images/{i['id']}/file", token=self.mgr["token"], raw=True); self.assertEqual(s, 200); self.assertEqual(raw[:3], b"\xff\xd8\xff")
        r = urllib.request.urlopen(BASE + f"/api/images/{i['id']}/file?token={self.mgr['token']}"); self.assertEqual(r.headers["Content-Type"], "image/jpeg")
        self.assertEqual(req("POST", f"/api/trees/{tid}/images", {"image_type": "FULL_TREE", "data_base64": base64.b64encode(b"not an image").decode()}, self.sur["token"])[0], 400)
        self.assertEqual(req("POST", f"/api/trees/{tid}/images", {"image_type": "BAD", "data_base64": jpeg()}, self.sur["token"])[0], 400)
        self.assertEqual(req("POST", f"/api/trees/{tid}/images", {"image_type": "FULL_TREE", "data_base64": jpeg()}, self.sur2["token"])[0], 404)
        self.assertEqual(len(req("GET", f"/api/trees/{tid}", token=self.sur["token"])[1]["images"]), 2)

    # ---- AI
    def test_07_ai_species_via_mock_plantnet(self):
        s, d = req("POST", "/api/ai/species", {"images": [{"data_base64": jpeg(), "organ": "habit"}, {"data_base64": jpeg(), "organ": "bark"}]}, self.sur["token"])
        self.assertEqual(s, 200, d); self.assertEqual(d["top"]["scientific_name"], "Azadirachta indica"); self.assertEqual(d["top"]["confidence"], 94.0)
        self.assertEqual(d["top"]["species_id"], self.neem); self.assertEqual(len(d["alternatives"]), 1)
        self.assertEqual((MockPlantNet.seen["images"], MockPlantNet.seen["organs"]), (2, 2))
        self.assertEqual(req("POST", "/api/ai/species", {"images": [{"data_base64": jpeg()}]}, self.view["token"])[0], 403)
        # unknown species from AI is created with a default-parameter flag and saved with prediction + provenance
        b = self.tree_body(species_id=None, new_species={"scientific_name": "Ficus virens", "common_name": "Pilkhan"}, species_source="AI_PREDICTED",
                           ai_prediction={"engine": "plantnet", "top_label": "Ficus virens", "confidence": 71.2, "alternatives": [], "accepted": True})
        s, t = req("POST", "/api/trees", b, self.sur["token"]); self.assertEqual(s, 201, t)
        d = req("GET", f"/api/trees/{t['id']}", token=self.sur["token"])[1]
        self.assertEqual((d["species_source"], d["data_quality"], d["ai_predictions"][0]["confidence"]), ("AI_PREDICTED", "MEDIUM", 71.2))

    def test_08_ai_unavailable_is_honest(self):
        env = {**self.env, "AI_PORT": "18002"}; env.pop("PLANTNET_API_KEY")
        p = subprocess.Popen([sys.executable, os.path.join(ROOT, "ai-service-python", "server.py")], env=env)
        try:
            for _ in range(40):
                try: urllib.request.urlopen("http://127.0.0.1:18002/health"); break
                except Exception: time.sleep(0.2)
            r = urllib.request.Request("http://127.0.0.1:18002/species", data=json.dumps({"images": [{"data_base64": jpeg()}]}).encode(), headers={"Content-Type": "application/json"})
            with self.assertRaises(urllib.error.HTTPError) as cm: urllib.request.urlopen(r)
            self.assertEqual(cm.exception.code, 503); self.assertEqual(json.loads(cm.exception.read())["error"], "MODEL_UNAVAILABLE")
        finally: p.terminate()

    def test_09_health_suggest_and_estimate(self):
        s, d = req("POST", "/api/ai/health-suggest", {"leaf_condition": "GOOD", "branch_condition": "GOOD", "trunk_condition": "GOOD"}, self.sur["token"]); self.assertEqual(d["suggestion"], "HEALTHY"); self.assertFalse(d["ai_generated"])
        s, d = req("POST", "/api/ai/health-suggest", {"leaf_condition": "POOR", "branch_condition": "POOR", "trunk_condition": "POOR", "pest_damage": True, "disease_symptoms": True}, self.sur["token"]); self.assertEqual(d["suggestion"], "CRITICAL")
        s, d = req("POST", "/api/carbon/estimate", {"species_id": self.neem, "girth_cm": 125, "height_m": 16.4}, self.sur["token"])
        self.assertEqual(s, 200); self.assertAlmostEqual(d["dbh_cm"], 39.79, 2); self.assertTrue(d["carbon"]["parameters"]["is_estimate"]); self.assertAlmostEqual(d["age"]["age_years"], 33.2, 1)
        self.assertEqual(req("POST", "/api/carbon/estimate", {"height_m": 0, "girth_cm": 100}, self.sur["token"])[0], 400)

    # ---- listing / gis / dashboard / reports
    def test_10_inventory_gis_dashboard_reports(self):
        for i in range(12):
            req("POST", "/api/trees", self.tree_body(latitude=18.5 + i / 100, longitude=73.8 + i / 100, measurement={"height_m": 8 + i, "girth_cm": 60 + 5 * i}), self.sur["token"])
        s, d = req("GET", "/api/trees?size=5&page=2&sort=height_m&dir=asc", token=self.mgr["token"]); self.assertEqual((s, len(d["items"]), d["size"]), (200, 5, 5)); self.assertGreater(d["total"], 12)
        hs = [x["height_m"] for x in d["items"]]; self.assertEqual(hs, sorted(hs))
        self.assertGreater(req("GET", "/api/trees?search=Neem", token=self.mgr["token"])[1]["total"], 0)
        self.assertEqual(req("GET", "/api/trees?search=zzzz", token=self.mgr["token"])[1]["total"], 0)
        self.assertEqual(req("GET", "/api/trees?sort=password;drop", token=self.mgr["token"])[0], 200)   # injection-safe sort
        self.assertEqual(req("GET", "/api/trees?search=%27%20OR%201%3D1--", token=self.mgr["token"])[1]["total"], 0)
        g = req("GET", f"/api/gis/trees?project_id={self.pid}&health=HEALTHY", token=self.mgr["token"])[1]
        self.assertEqual(g["type"], "FeatureCollection"); self.assertGreater(len(g["features"]), 10); self.assertIn("carbon_kg", g["features"][0]["properties"])
        dash = req("GET", "/api/dashboard", token=self.mgr["token"])[1]; k = dash["kpis"]
        _, lst = req("GET", "/api/trees?size=100&status=SUBMITTED", token=self.mgr["token"])
        _, ap = req("GET", "/api/trees?size=100&status=APPROVED", token=self.mgr["token"])
        self.assertEqual(k["total_trees"], lst["total"] + ap["total"])
        self.assertAlmostEqual(k["carbon_kg"], sum(t["carbon_kg"] for t in lst["items"] + ap["items"]), delta=1)
        self.assertAlmostEqual(k["co2e_kg"], k["carbon_kg"] * 44 / 12, delta=k["total_trees"] * 0.01)
        self.assertTrue(dash["species_distribution"] and dash["sequestration_trend"] and dash["insights"] and dash["projects"])
        for fmt, magic in (("CSV", b"\xef\xbb\xbf"), ("XLSX", b"PK"), ("PDF", b"%PDF")):
            for rt in ("INVENTORY", "SPECIES_DIVERSITY", "HEALTH", "BIOMASS", "CARBON_STORAGE", "ANNUAL_SEQUESTRATION", "PROJECT_PERFORMANCE"):
                s, raw = req("GET", f"/api/reports/download?type={rt}&format={fmt}", token=self.mgr["token"], raw=True); self.assertEqual(s, 200, (rt, fmt)); self.assertTrue(raw.startswith(magic), (rt, fmt))
        s, raw = req("GET", "/api/reports/download?type=CARBON_STORAGE&format=XLSX", token=self.mgr["token"], raw=True)
        import openpyxl; wb = openpyxl.load_workbook(io.BytesIO(raw)); self.assertEqual(wb.sheetnames[0], "Data"); self.assertIn("Chave", " ".join(str(c[0].value) for c in wb["Methods and quality"].iter_rows()))
        self.assertEqual(req("GET", "/api/reports/download?type=NOPE&format=PDF", token=self.mgr["token"])[0], 400)
        self.assertEqual(req("GET", "/api/reports/download?type=HEALTH&format=PDF", token=self.mgr2["token"], raw=True)[0], 200)
        self.assertEqual(req("GET", f"/api/reports/download?type=HEALTH&format=PDF&project_id={self.pid}", token=self.mgr2["token"])[0], 404)

    def test_11_projects_orgs_users_settings(self):
        _, p = req("POST", "/api/projects", {"name": "Temp", "target_tree_count": 5}, self.mgr["token"])
        self.assertEqual(req("POST", "/api/projects", {"name": "Temp"}, self.mgr["token"])[0], 409)
        self.assertEqual(req("PUT", f"/api/projects/{p['id']}", {"name": "Temp2", "status": "COMPLETED"}, self.mgr["token"])[0], 200)
        self.assertEqual(req("DELETE", f"/api/projects/{p['id']}", token=self.mgr["token"])[0], 200)
        self.assertEqual(req("DELETE", f"/api/projects/{self.pid}", token=self.mgr["token"])[0], 409)     # has trees
        self.assertEqual(req("POST", f"/api/projects/{self.pid}/surveyors", {"surveyor_id": self.view["user"]["id"]}, self.mgr["token"])[0], 400)
        self.assertEqual(req("DELETE", f"/api/organizations/{self.o1}", token=self.admin)[0], 409)
        self.assertEqual(req("PUT", f"/api/users/{self.sur['user']['id']}", {"role": "VIEWER", "active": True}, self.mgr["token"])[0], 200)
        self.assertEqual(req("POST", "/api/trees", self.tree_body(), self.sur["token"])[0], 403)           # demoted
        req("PUT", f"/api/users/{self.sur['user']['id']}", {"role": "SURVEYOR"}, self.mgr["token"])
        self.assertEqual(req("PUT", f"/api/users/{self.mgr['user']['id']}", {"active": False}, self.mgr["token"])[0], 403)  # manager cannot touch managers
        self.assertEqual(req("PUT", "/api/users/1", {"active": False}, self.admin)[0], 400)                                  # admin cannot deactivate self
        self.assertEqual(req("PUT", "/api/settings", {"root_shoot": 0.3, "carbon_fraction": 0.47}, self.admin)[0], 200)
        _, c = req("POST", "/api/carbon/estimate", {"species_id": self.neem, "girth_cm": 125, "height_m": 16.4}, self.sur["token"]); self.assertAlmostEqual(c["carbon"]["parameters"]["root_shoot"], 0.3)
        req("PUT", "/api/settings", {"root_shoot": 0.26, "carbon_fraction": 0.47}, self.admin)
        self.assertEqual(req("PUT", "/api/settings", {"root_shoot": 5, "carbon_fraction": 0.47}, self.admin)[0], 400)
        s, a = req("GET", "/api/audit", token=self.admin); self.assertGreater(len(a), 10)
        self.assertEqual(req("GET", "/api/settings", token=self.sur["token"])[1]["ai_service"]["status"], "UP")

    def test_12_static_and_errors(self):
        r = urllib.request.urlopen(BASE + "/"); self.assertIn(b"<html", r.read().lower())
        self.assertEqual(req("GET", "/api/nope", token=self.admin)[0], 404)
        r = urllib.request.Request(BASE + "/api/auth/login", data=b"{bad", method="POST")
        with self.assertRaises(urllib.error.HTTPError) as cm: urllib.request.urlopen(r)
        self.assertEqual(cm.exception.code, 400)
        for evil in ("/..%2f..%2fbackend/server.py", "/%2e%2e/%2e%2e/backend/server.py", "/..%5c..%5cbackend%5cserver.py"):
            body = urllib.request.urlopen(BASE + evil).read()
            self.assertNotIn(b"ROUTES", body); self.assertNotIn(b"SECRET", body)
        self.assertEqual(urllib.request.urlopen(BASE + "/data/jwt.secret").read().lower().count(b"<html"), 1)   # falls back to SPA, not the secret

if __name__ == "__main__":
    unittest.main(verbosity=2)

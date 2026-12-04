"""Browser tests (headless Chromium via Playwright) driving the real UI against the real servers.
Leaflet (CDN, needs internet) is replaced by a recording stub, so map *logic* is tested, not tile rendering."""
import base64, json, os, shutil, subprocess, sys, tempfile, threading, time, unittest, urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from playwright.sync_api import sync_playwright, expect
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT, AIPORT, MOCK = 28080, 28001, 28099
BASE = f"http://127.0.0.1:{PORT}"
LEAFLET_STUB = """
window.L={_m:[],map(){const h={};const m={setView(){return m},fitBounds(){},on(e,f){h[e]=f},addLayer(){},_h:h};window.__map=m;return m},
tileLayer(){return{addTo(){}}},divIcon(o){return o},
marker(ll,o){const k={ll,o,addTo(){L._m.push(k);return k},bindPopup(){return k},setLatLng(x){k.ll=x},getLatLng(){return{lat:k.ll[0],lng:k.ll[1]}},on(){}};return k},
markerClusterGroup(){return{clearLayers(){L._m=[]},addLayer(){}}},layerGroup(){return{clearLayers(){L._m=[]},addLayer(){}}}};"""

class Mock(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        self.rfile.read(int(self.headers["Content-Length"]))
        out = json.dumps({"version": "mock", "results": [{"score": 0.91, "species": {"scientificNameWithoutAuthor": "Azadirachta indica", "commonNames": ["Neem"], "family": {"scientificNameWithoutAuthor": "Meliaceae"}}},
                          {"score": 0.05, "species": {"scientificNameWithoutAuthor": "Melia azedarach", "commonNames": ["Bakain"]}}]}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(out)

def api(method, path, body=None, token=None):
    r = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    return json.loads(urllib.request.urlopen(r).read())

class UI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(); cls.mock = HTTPServer(("127.0.0.1", MOCK), Mock); threading.Thread(target=cls.mock.serve_forever, daemon=True).start()
        env = {**os.environ, "UTC_DATA_DIR": cls.tmp, "AI_PORT": str(AIPORT), "PORT": str(PORT), "AI_SERVICE_URL": f"http://127.0.0.1:{AIPORT}", "PLANTNET_API_KEY": "k", "PLANTNET_URL": f"http://127.0.0.1:{MOCK}/x"}
        cls.procs = [subprocess.Popen([sys.executable, os.path.join(ROOT, "ai-service-python", "server.py")], env=env, stdout=subprocess.DEVNULL),
                     subprocess.Popen([sys.executable, os.path.join(ROOT, "backend", "server.py")], env=env, stdout=subprocess.DEVNULL)]
        for _ in range(60):
            try: urllib.request.urlopen(BASE + "/api/health"); urllib.request.urlopen(f"http://127.0.0.1:{AIPORT}/health"); break
            except Exception: time.sleep(.2)
        adm = api("POST", "/api/auth/login", {"email": "admin@utc.local", "password": "Admin@123"})["token"]
        org = api("POST", "/api/organizations", {"name": "Pune Municipal Corporation", "city": "Pune"}, adm)["id"]
        for role, email in (("ORG_MANAGER", "mgr@pmc.in"), ("SURVEYOR", "sur@pmc.in"), ("VIEWER", "view@pmc.in")):
            api("POST", "/api/users", {"full_name": role.title(), "email": email, "password": "Passw0rd!", "role": role, "organization_id": org}, adm)
        mt = api("POST", "/api/auth/login", {"email": "mgr@pmc.in", "password": "Passw0rd!"})["token"]
        pid = api("POST", "/api/projects", {"name": "Pune Metro Phase 2", "target_tree_count": 100, "center_lat": 18.5204, "center_lng": 73.8567}, mt)["id"]
        uid = [u for u in api("GET", "/api/users", token=mt) if u["email"] == "sur@pmc.in"][0]["id"]
        api("POST", f"/api/projects/{pid}/surveyors", {"surveyor_id": uid}, mt)
        import cv2, numpy as np
        cls.img = os.path.join(cls.tmp, "tree.jpg"); cv2.imwrite(cls.img, np.random.default_rng(3).integers(0, 255, (800, 1000, 3), dtype=np.uint8))
        cls.pw = sync_playwright().start(); cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close(); cls.pw.stop()
        for p in cls.procs: p.terminate(); p.wait()
        cls.mock.shutdown(); shutil.rmtree(cls.tmp, ignore_errors=True)

    def page(self):
        ctx = self.browser.new_context(accept_downloads=True, viewport={"width": 1366, "height": 900}); pg = ctx.new_page(); self.errors = []
        pg.on("pageerror", lambda e: self.errors.append(str(e))); pg.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and self.errors.append(m.text))
        pg.route("**/unpkg.com/**", lambda r: r.fulfill(status=200, content_type="application/javascript" if r.request.url.endswith(".js") else "text/css", body=LEAFLET_STUB if r.request.url.endswith("leaflet.js") else ""))
        return pg

    def login(self, pg, email, pw="Passw0rd!"):
        pg.goto(BASE + "/#/login"); pg.fill("#a-email", email); pg.fill("#a-pw", pw); pg.click("#a-go"); pg.wait_for_selector(".side")

    def test_1_surveyor_registers_tree_manager_approves(self):
        pg = self.page(); self.login(pg, "sur@pmc.in")
        nav = pg.inner_text(".nav"); self.assertIn("Tree Registration", nav); self.assertNotIn("User Management", nav); self.assertNotIn("Organizations", nav)
        pg.goto(BASE + "/#/trees/new"); pg.wait_for_selector("#w-project")
        pg.select_option("#w-project", label="Pune Metro Phase 2"); pg.fill("#w-city", "Pune"); pg.fill("#w-area", "Shivajinagar"); pg.click("#wz-next")
        pg.wait_for_selector("[data-t=FULL_TREE]"); pg.check("#w-proto")
        pg.set_input_files("[data-t=FULL_TREE]", self.img); pg.wait_for_selector("#q-FULL_TREE .badge"); self.assertIn("passed", pg.inner_text("#q-FULL_TREE").lower())
        pg.click("#wz-next"); pg.wait_for_selector("#w-ai"); pg.click("#w-ai"); pg.wait_for_selector("[data-pick]")
        self.assertIn("91", pg.inner_text("#w-ai-out")); self.assertIn("Neem", pg.inner_text("#w-ai-out")); pg.click("[data-pick='0']"); pg.wait_for_selector("#w-species")
        self.assertIn("Neem", pg.eval_on_selector("#w-species", "e=>e.options[e.selectedIndex].text")); pg.click("#wz-next")
        pg.wait_for_selector("#w-h"); pg.click("#wz-next"); self.assertIn("height", pg.inner_text("#wz-err").lower())       # validation
        pg.fill("#w-h", "16.4"); pg.fill("#w-g", "125"); self.assertEqual(pg.input_value("#w-d"), "39.79"); pg.fill("#w-c", "9.2"); pg.click("#wz-next")
        pg.wait_for_selector("#w-overall"); pg.click("#wz-next"); self.assertIn("condition", pg.inner_text("#wz-err").lower())
        pg.click("#w-suggest"); pg.wait_for_selector("#w-use"); pg.click("#w-use"); self.assertEqual(pg.input_value("#w-overall"), "HEALTHY"); pg.click("#wz-next")
        pg.wait_for_selector("#w-est .kpi"); txt = pg.inner_text("#w-est"); self.assertIn("estimated", txt.lower()); self.assertIn("Chave2014", txt); pg.click("#wz-next")
        pg.wait_for_selector("#w-lat"); pg.click("#wz-next"); self.assertIn("location", pg.inner_text("#wz-err").lower())
        pg.evaluate("window.__map._h.click({latlng:{lat:18.5204,lng:73.8567}})"); self.assertEqual(pg.input_value("#w-lat"), "18.5204"); pg.click("#wz-next")
        pg.wait_for_selector("#wz-submit"); self.assertIn("AI-assisted", pg.inner_text("#wz-body")); pg.click("#wz-submit")
        pg.wait_for_selector("text=Image gallery"); body = pg.inner_text("#view"); self.assertIn("UTC-", body); self.assertIn("SUBMITTED", body.upper()); self.assertIn("AI-predicted", body)
        pg.wait_for_selector(".gallery img"); self.assertTrue(pg.eval_on_selector(".gallery img", "i=>i.complete&&i.naturalWidth>0"))   # image retrieved with auth token
        code = pg.inner_text("h1"); self.assertFalse(self.errors, self.errors)
        # --- manager approves
        pg2 = self.page(); self.login(pg2, "mgr@pmc.in"); pg2.goto(BASE + "/#/inventory"); pg2.wait_for_selector(f"text={code}"); pg2.click(f"a:text('{code}')")
        pg2.wait_for_selector("#t-approve"); pg2.click("#t-approve"); pg2.click("#m-save"); pg2.wait_for_selector("text=APPROVED"); self.assertIn("HIGH", pg2.inner_text("#view").upper())
        pg2.goto(BASE + "/#/dashboard"); pg2.wait_for_selector(".kpi"); self.assertEqual(pg2.inner_text(".kpi .v").strip(), "1")
        self.assertIn("Neem", pg2.inner_text("#dash")); self.assertIn("estimate", pg2.inner_text("#dash").lower())
        pg2.goto(BASE + "/#/map"); pg2.wait_for_selector("#m-count"); pg2.wait_for_function("document.querySelector('#m-count').textContent.includes('1 tree')")
        self.assertEqual(pg2.evaluate("L._m.length"), 1)
        pg2.goto(BASE + "/#/carbon"); pg2.wait_for_selector("text=Calculation method"); self.assertIn("Neem", pg2.inner_text("#view"))
        pg2.goto(BASE + "/#/reports"); pg2.wait_for_selector("[data-r=CARBON_STORAGE]")
        for fmt, ext in (("PDF", ".pdf"), ("XLSX", ".xlsx"), ("CSV", ".csv")):
            with pg2.expect_download() as d: pg2.click(f"[data-r=CARBON_STORAGE][data-f={fmt}]")
            self.assertTrue(d.value.suggested_filename.endswith(ext)); self.assertGreater(os.path.getsize(d.value.path()), 200)
        pg2.goto(BASE + "/#/inventory"); pg2.wait_for_selector("tbody tr"); pg2.fill("#i-search", "zzzz"); pg2.wait_for_selector("text=No trees match"); pg2.fill("#i-search", "Neem"); pg2.wait_for_selector(f"text={code}")
        self.assertFalse(self.errors, self.errors)

    def test_2_viewer_and_auth_ui(self):
        pg = self.page(); pg.goto(BASE + "/#/dashboard"); pg.wait_for_selector("#a-email")        # unauthenticated -> login
        pg.fill("#a-email", "view@pmc.in"); pg.fill("#a-pw", "wrong"); pg.click("#a-go"); pg.wait_for_selector(".err"); self.assertIn("Invalid", pg.inner_text(".err"))
        pg.fill("#a-pw", "Passw0rd!"); pg.click("#a-go"); pg.wait_for_selector(".side"); nav = pg.inner_text(".nav")
        for hidden in ("Tree Registration", "AI Identification", "Tree Assessment", "User Management", "Organizations"): self.assertNotIn(hidden, nav)
        pg.goto(BASE + "/#/trees/new"); pg.wait_for_selector("text=Not available")
        pg.click("#theme"); self.assertEqual(pg.evaluate("document.documentElement.dataset.theme"), "dark")
        pg.reload(); pg.wait_for_selector(".side"); self.assertEqual(pg.evaluate("document.documentElement.dataset.theme"), "dark")
        pg.click("#logout"); pg.wait_for_selector("#a-email")
        pg.goto(BASE + "/#/register"); pg.wait_for_selector("#r-org option:nth-child(2)", state="attached"); pg.fill("#r-name", "Newbie"); pg.fill("#a-email", "newbie@x.in"); pg.fill("#a-pw", "longenough"); pg.select_option("#r-org", index=1); pg.click("#a-go")
        pg.wait_for_selector("#a-go"); pg.wait_for_selector(".toast"); self.assertFalse(self.errors, self.errors)

    def test_3_admin_pages(self):
        pg = self.page(); self.login(pg, "admin@utc.local", "Admin@123")
        for route, marker in (("projects", "Pune Metro Phase 2"), ("users", "Surveyor"), ("orgs", "Pune Municipal Corporation"), ("settings", "Species reference data"), ("ai", "Identify species"), ("assess", "Save assessment"), ("inventory", "Tree Inventory"), ("map", "GIS Tree Map")):
            pg.goto(BASE + "/#/" + route); pg.wait_for_selector(f"#view >> text={marker}"); 
        pg.goto(BASE + "/#/orgs"); pg.click("#o-new"); pg.fill("#o-name", "Green City Trust"); pg.click("#m-save"); pg.wait_for_selector("text=Green City Trust")
        pg.goto(BASE + "/#/settings"); pg.wait_for_selector("#c-save"); pg.fill("#c-rs", "9"); pg.click("#c-save"); pg.wait_for_selector(".toast.bad")
        pg.goto(BASE + "/#/projects"); pg.click("[data-assign]"); pg.wait_for_selector("[data-s][checked], [data-s]"); pg.click("#m-cancel")
        pg.goto(BASE + "/#/users"); pg.click("#u-new"); pg.fill("#u-name", "Test Surveyor"); pg.fill("#u-email", "ts@pmc.in"); pg.fill("#u-pw", "Passw0rd!"); pg.select_option("#u-org", index=1); pg.click("#m-save"); pg.wait_for_selector("text=ts@pmc.in")
        self.assertFalse(self.errors, self.errors)

if __name__ == "__main__":
    unittest.main(verbosity=2)

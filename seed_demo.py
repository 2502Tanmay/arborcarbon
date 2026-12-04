"""OPTIONAL demo data. Creates a demo organization, users, a project and ~30 trees through the REAL API.
Every demo tree is labelled 'DEMO DATA' in its location note. Measurements are randomly generated - NOT real survey data.
Run with the backend running:  python seed_demo.py"""
import json, random, urllib.request, os
BASE = os.environ.get("UTC_URL", "http://127.0.0.1:8080"); random.seed(42)
def api(m, p, b=None, t=None):
    r = urllib.request.Request(BASE + p, method=m, data=json.dumps(b).encode() if b is not None else None, headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + t} if t else {})})
    try: return json.loads(urllib.request.urlopen(r).read())
    except urllib.error.HTTPError as e: return {"_err": json.loads(e.read())}
adm = api("POST", "/api/auth/login", {"email": "admin@utc.local", "password": os.environ.get("UTC_ADMIN_PASSWORD", "Admin@123")})["token"]
orgs = {o["name"]: o["id"] for o in api("GET", "/api/organizations", t=adm)}
if "Pune Municipal Corporation (Demo)" in orgs: print("Demo data already present."); raise SystemExit
org = api("POST", "/api/organizations", {"name": "Pune Municipal Corporation (Demo)", "city": "Pune"}, adm)["id"]
for role, em in (("ORG_MANAGER", "manager@demo.in"), ("SURVEYOR", "surveyor@demo.in"), ("VIEWER", "viewer@demo.in")):
    api("POST", "/api/users", {"full_name": "Demo " + role.title().replace("_", " "), "email": em, "password": "Demo@1234", "role": role, "organization_id": org}, adm)
mt = api("POST", "/api/auth/login", {"email": "manager@demo.in", "password": "Demo@1234"})["token"]
st = api("POST", "/api/auth/login", {"email": "surveyor@demo.in", "password": "Demo@1234"}); sid = st["user"]["id"]; st = st["token"]
projs = [api("POST", "/api/projects", {"name": n, "city": "Pune", "target_tree_count": tg, "center_lat": la, "center_lng": ln}, mt)["id"] for n, tg, la, ln in
         (("Pune Metro Expansion Phase 2", 40, 18.5204, 73.8567), ("Baner Road Greening", 25, 18.559, 73.7868))]
for p in projs: api("POST", f"/api/projects/{p}/surveyors", {"surveyor_id": sid}, mt)
sp = api("GET", "/api/species", t=st)
for i in range(30):
    s = random.choice(sp); pj = random.choice(projs); dbh = random.uniform(12, 70); h = min(30, 4 + dbh * random.uniform(.2, .35)); cond = random.choices(["HEALTHY", "MODERATE", "UNHEALTHY", "CRITICAL"], [6, 3, 1.2, .4])[0]
    lvl = {"HEALTHY": "GOOD", "MODERATE": "FAIR", "UNHEALTHY": "POOR", "CRITICAL": "POOR"}[cond]
    r = api("POST", "/api/trees", {"project_id": pj, "city": "Pune", "area": random.choice(["Shivajinagar", "Baner", "Kothrud", "Swargate", "Aundh"]), "location_text": "DEMO DATA", "species_id": s["id"], "species_source": "MANUAL",
        "latitude": 18.49 + random.random() * .09, "longitude": 73.78 + random.random() * .12, "measurement": {"height_m": round(h, 1), "girth_cm": round(dbh * 3.14159, 1), "canopy_width_m": round(2 + dbh / 8, 1)},
        "health": {"leaf_condition": lvl, "branch_condition": lvl, "trunk_condition": "GOOD" if cond != "CRITICAL" else "POOR", "pest_damage": cond in ("UNHEALTHY", "CRITICAL"), "overall_condition": cond}, "submit": True}, st)
    if i % 3 != 2 and "id" in r: api("POST", f"/api/trees/{r['id']}/review", {"decision": "APPROVE"}, mt)
print("Demo data created. Logins: manager@demo.in / surveyor@demo.in / viewer@demo.in  (password Demo@1234)")

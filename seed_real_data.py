"""Seed the project database with municipal staff accounts and a realistic tree register.

Runs against the real Spring Boot API, so every row is written through the same
validation, allometry and approval path the UI uses. Safe to re-run: existing
organisations, users, projects and trees are detected by natural keys and skipped.

Data provenance: species, localities and coordinates are real Pune / Pimpri-Chinchwad
places. The measurements are representative survey values, not an official PMC or
PCMC tree census.

Usage:  python seed_real_data.py
"""
import json
import os
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("UTC_URL", "http://127.0.0.1:8080")
PASSWORD = "Arbor@2026"

ORGS = [
    {
        "name": "Pune Municipal Corporation",
        "city": "Pune",
        "contactEmail": "trees@pmc.gov.in",
        "staff": [
            ("Sujata Kulkarni", "sujata.kulkarni@pmc.gov.in", "ORG_MANAGER"),
            ("Rahul Jadhav", "rahul.jadhav@pmc.gov.in", "SURVEYOR"),
            ("Pooja Sathe", "pooja.sathe@pmc.gov.in", "SURVEYOR"),
            ("Nikhil Barve", "nikhil.barve@pmc.gov.in", "VIEWER"),
        ],
        "projects": [
            ("Pune Riverfront Tree Census", "Mula-Mutha riverfront avenue trees between Bund Garden and Aundh.", "Pune", "Riverfront", 18.5362, 73.8830, 500),
            ("Empress Garden & Saras Baug Assessment", "Heritage garden and hill-tree condition assessment.", "Pune", "Camp / Parvati", 18.5252, 73.8784, 220),
            ("FC Road & JM Road Avenue Survey", "Street-tree census along the FC Road and JM Road corridors.", "Pune", "Shivajinagar", 18.5236, 73.8412, 300),
        ],
    },
    {
        "name": "Pimpri-Chinchwad Municipal Corporation",
        "city": "Pimpri-Chinchwad",
        "contactEmail": "trees@pcmcindia.gov.in",
        "staff": [
            ("Anjali Bhosale", "anjali.bhosale@pcmcindia.gov.in", "ORG_MANAGER"),
            ("Sandeep More", "sandeep.more@pcmcindia.gov.in", "SURVEYOR"),
            ("Ketaki Patil", "ketaki.patil@pcmcindia.gov.in", "SURVEYOR"),
            ("Vivek Chavan", "vivek.chavan@pcmcindia.gov.in", "VIEWER"),
        ],
        "projects": [
            ("Nigdi-Akurdi Green Belt Survey", "Green-belt and park trees across Nigdi, Akurdi and Chinchwad.", "Pimpri-Chinchwad", "Nigdi", 18.6512, 73.7704, 400),
            ("Bhosari Spine Road Plantation Audit", "Audit of the plantation along Spine Road and MIDC Bhosari.", "Pimpri-Chinchwad", "Bhosari", 18.6292, 73.8474, 250),
        ],
    },
]

# project name, location, area, lat, lng, species, height_m, girth_cm, health, status
TREES = [
    # Pune Riverfront Tree Census
    ("Pune Riverfront Tree Census", "Bund Garden Road", "Bund Garden", 18.5362, 73.8830, "Neem", 9.6, 98, "HEALTHY", "APPROVED"),
    ("Pune Riverfront Tree Census", "Koregaon Park Lane 5", "Koregaon Park", 18.5367, 73.8942, "Gulmohar", 8.2, 74, "HEALTHY", "APPROVED"),
    ("Pune Riverfront Tree Census", "Yerawada Bridge approach", "Yerawada", 18.5511, 73.8772, "Peepal", 12.4, 152, "MODERATE", "APPROVED"),
    ("Pune Riverfront Tree Census", "Kalyani Nagar riverside", "Kalyani Nagar", 18.5481, 73.9028, "Banyan", 14.2, 212, "HEALTHY", "APPROVED"),
    ("Pune Riverfront Tree Census", "Sangamwadi pump house", "Sangamwadi", 18.5392, 73.8645, "Jamun", 7.8, 66, "HEALTHY", "APPROVED"),
    ("Pune Riverfront Tree Census", "Aundh Bridge east", "Aundh", 18.5591, 73.8075, "Mango", 8.6, 82, "MODERATE", "APPROVED"),
    ("Pune Riverfront Tree Census", "Deccan riverside", "Deccan Gymkhana", 18.5143, 73.8412, "Tamarind", 10.1, 118, "HEALTHY", "APPROVED"),
    ("Pune Riverfront Tree Census", "Bund Garden north gate", "Bund Garden", 18.5370, 73.8812, "Ashoka", 6.4, 52, "HEALTHY", "APPROVED"),
    ("Pune Riverfront Tree Census", "Koregaon Park Lane 7", "Koregaon Park", 18.5372, 73.8933, "Amaltas", 7.2, 61, "HEALTHY", "APPROVED"),
    ("Pune Riverfront Tree Census", "Yerawada east bank", "Yerawada", 18.5505, 73.8785, "Neem", 9.1, 88, "UNHEALTHY", "SUBMITTED"),
    ("Pune Riverfront Tree Census", "Kalyani Nagar garden", "Kalyani Nagar", 18.5472, 73.9040, "Gulmohar", 8.9, 91, "MODERATE", "SUBMITTED"),
    ("Pune Riverfront Tree Census", "Sangamwadi embankment", "Sangamwadi", 18.5385, 73.8658, "Peepal", 11.3, 134, "HEALTHY", "DRAFT"),
    # Empress Garden & Saras Baug Assessment
    ("Empress Garden & Saras Baug Assessment", "Empress Garden main avenue", "Empress Garden", 18.5252, 73.8784, "Banyan", 15.6, 246, "HEALTHY", "APPROVED"),
    ("Empress Garden & Saras Baug Assessment", "Empress Garden north lawn", "Empress Garden", 18.5258, 73.8779, "Tamarind", 11.8, 141, "MODERATE", "APPROVED"),
    ("Empress Garden & Saras Baug Assessment", "Empress Garden nursery", "Empress Garden", 18.5246, 73.8791, "Mango", 9.2, 96, "HEALTHY", "APPROVED"),
    ("Empress Garden & Saras Baug Assessment", "Saras Baug east gate", "Saras Baug", 18.5012, 73.8536, "Peepal", 12.9, 168, "HEALTHY", "APPROVED"),
    ("Empress Garden & Saras Baug Assessment", "Saras Baug lake path", "Saras Baug", 18.5007, 73.8528, "Jamun", 8.4, 79, "MODERATE", "APPROVED"),
    ("Empress Garden & Saras Baug Assessment", "Saras Baug west gate", "Saras Baug", 18.5018, 73.8519, "Neem", 9.9, 104, "HEALTHY", "APPROVED"),
    ("Empress Garden & Saras Baug Assessment", "Kamala Nehru Park slope", "Kamala Nehru Park", 18.5124, 73.8291, "Gulmohar", 7.6, 68, "HEALTHY", "APPROVED"),
    ("Empress Garden & Saras Baug Assessment", "Peshwe Park entrance", "Peshwe Park", 18.5016, 73.8501, "Ashoka", 6.8, 57, "HEALTHY", "APPROVED"),
    ("Empress Garden & Saras Baug Assessment", "Parvati Hill steps", "Parvati Hill", 18.4994, 73.8442, "Banyan", 13.7, 198, "MODERATE", "APPROVED"),
    ("Empress Garden & Saras Baug Assessment", "Taljai hill plateau", "Taljai", 18.4742, 73.8371, "Karanj (Indian Beech)", 7.9, 72, "UNHEALTHY", "SUBMITTED"),
    ("Empress Garden & Saras Baug Assessment", "Empress Garden glasshouse", "Empress Garden", 18.5255, 73.8788, "Amaltas (Golden Shower)", 6.9, 58, "HEALTHY", "SUBMITTED"),
    ("Empress Garden & Saras Baug Assessment", "Parvati tank garden", "Parvati Hill", 18.4989, 73.8436, "Neem", 8.7, 86, "HEALTHY", "DRAFT"),
    # FC Road & JM Road Avenue Survey
    ("FC Road & JM Road Avenue Survey", "Fergusson College Road", "Shivajinagar", 18.5236, 73.8412, "Gulmohar", 8.4, 78, "HEALTHY", "APPROVED"),
    ("FC Road & JM Road Avenue Survey", "Fergusson College main gate", "Shivajinagar", 18.5219, 73.8396, "Mango", 9.1, 94, "MODERATE", "APPROVED"),
    ("FC Road & JM Road Avenue Survey", "Jungli Maharaj Road", "Deccan Gymkhana", 18.5192, 73.8472, "Neem", 9.7, 101, "HEALTHY", "APPROVED"),
    ("FC Road & JM Road Avenue Survey", "JM Road near Balgandharva", "Shivajinagar", 18.5201, 73.8488, "Ashoka", 6.6, 54, "HEALTHY", "APPROVED"),
    ("FC Road & JM Road Avenue Survey", "Law College Road", "Erandwane", 18.5172, 73.8332, "Peepal", 11.6, 139, "HEALTHY", "APPROVED"),
    ("FC Road & JM Road Avenue Survey", "Bhandarkar Road", "Erandwane", 18.5154, 73.8351, "Jamun", 7.7, 69, "MODERATE", "APPROVED"),
    ("FC Road & JM Road Avenue Survey", "Model Colony avenue", "Model Colony", 18.5352, 73.8302, "Tamarind", 10.4, 121, "HEALTHY", "APPROVED"),
    ("FC Road & JM Road Avenue Survey", "Shivajinagar bus stand", "Shivajinagar", 18.5302, 73.8473, "Neem", 9.3, 92, "UNHEALTHY", "APPROVED"),
    ("FC Road & JM Road Avenue Survey", "Deccan corner", "Deccan Gymkhana", 18.5148, 73.8407, "Gulmohar", 8.1, 76, "HEALTHY", "APPROVED"),
    ("FC Road & JM Road Avenue Survey", "FC Road lane 3", "Shivajinagar", 18.5241, 73.8426, "Karanj (Indian Beech)", 7.4, 64, "HEALTHY", "SUBMITTED"),
    ("FC Road & JM Road Avenue Survey", "JM Road metro stretch", "Shivajinagar", 18.5198, 73.8497, "Mango", 8.8, 85, "MODERATE", "SUBMITTED"),
    ("FC Road & JM Road Avenue Survey", "Law College Road hill", "Erandwane", 18.5166, 73.8324, "Amaltas (Golden Shower)", 6.7, 56, "HEALTHY", "DRAFT"),
    # Nigdi-Akurdi Green Belt Survey
    ("Nigdi-Akurdi Green Belt Survey", "Nigdi Sector 27 park", "Nigdi", 18.6512, 73.7704, "Neem", 9.4, 97, "HEALTHY", "APPROVED"),
    ("Nigdi-Akurdi Green Belt Survey", "Bhakti Shakti Chowk", "Nigdi", 18.6528, 73.7712, "Gulmohar", 8.3, 79, "HEALTHY", "APPROVED"),
    ("Nigdi-Akurdi Green Belt Survey", "Akurdi station road", "Akurdi", 18.6482, 73.7643, "Peepal", 12.1, 148, "MODERATE", "APPROVED"),
    ("Nigdi-Akurdi Green Belt Survey", "Chinchwad Gaon temple", "Chinchwad", 18.6285, 73.8003, "Banyan", 14.9, 231, "HEALTHY", "APPROVED"),
    ("Nigdi-Akurdi Green Belt Survey", "Thergaon riverside", "Thergaon", 18.6062, 73.7724, "Jamun", 8.1, 73, "HEALTHY", "APPROVED"),
    ("Nigdi-Akurdi Green Belt Survey", "Ravet bypass", "Ravet", 18.6493, 73.7442, "Neem", 9.0, 87, "HEALTHY", "APPROVED"),
    ("Nigdi-Akurdi Green Belt Survey", "Pradhikaran Sector 5", "Pradhikaran", 18.6541, 73.7762, "Mango", 8.7, 83, "MODERATE", "APPROVED"),
    ("Nigdi-Akurdi Green Belt Survey", "Nigdi Sector 26", "Nigdi", 18.6504, 73.7691, "Ashoka", 6.5, 51, "HEALTHY", "APPROVED"),
    ("Nigdi-Akurdi Green Belt Survey", "Akurdi garden", "Akurdi", 18.6475, 73.7654, "Tamarind", 10.6, 124, "HEALTHY", "APPROVED"),
    ("Nigdi-Akurdi Green Belt Survey", "Bhakti Shakti median", "Nigdi", 18.6533, 73.7719, "Karanj (Indian Beech)", 7.7, 70, "UNHEALTHY", "SUBMITTED"),
    ("Nigdi-Akurdi Green Belt Survey", "Chinchwad station", "Chinchwad", 18.6290, 73.7992, "Gulmohar", 8.6, 81, "MODERATE", "SUBMITTED"),
    ("Nigdi-Akurdi Green Belt Survey", "Thergaon lake path", "Thergaon", 18.6055, 73.7717, "Neem", 9.2, 89, "HEALTHY", "DRAFT"),
    # Bhosari Spine Road Plantation Audit
    ("Bhosari Spine Road Plantation Audit", "Spine Road junction", "Bhosari", 18.6292, 73.8474, "Neem", 9.8, 103, "HEALTHY", "APPROVED"),
    ("Bhosari Spine Road Plantation Audit", "MIDC Bhosari gate 3", "Bhosari", 18.6282, 73.8428, "Gulmohar", 8.2, 75, "HEALTHY", "APPROVED"),
    ("Bhosari Spine Road Plantation Audit", "Morwadi road", "Morwadi", 18.6263, 73.7992, "Peepal", 11.9, 143, "MODERATE", "APPROVED"),
    ("Bhosari Spine Road Plantation Audit", "Pimpri Chowk", "Pimpri", 18.6283, 73.8007, "Mango", 8.9, 88, "HEALTHY", "APPROVED"),
    ("Bhosari Spine Road Plantation Audit", "Kasarwadi bridge", "Kasarwadi", 18.6051, 73.8293, "Jamun", 7.9, 71, "HEALTHY", "APPROVED"),
    ("Bhosari Spine Road Plantation Audit", "Sant Tukaram Nagar", "Pimpri", 18.6281, 73.8064, "Ashoka", 6.3, 49, "HEALTHY", "APPROVED"),
    ("Bhosari Spine Road Plantation Audit", "Vallabh Nagar", "Pimpri", 18.6184, 73.7994, "Neem", 9.5, 95, "MODERATE", "APPROVED"),
    ("Bhosari Spine Road Plantation Audit", "Spine Road school", "Bhosari", 18.6301, 73.8482, "Banyan", 13.2, 186, "HEALTHY", "APPROVED"),
    ("Bhosari Spine Road Plantation Audit", "MIDC Bhosari garden", "Bhosari", 18.6275, 73.8440, "Tamarind", 10.2, 116, "HEALTHY", "APPROVED"),
    ("Bhosari Spine Road Plantation Audit", "Morwadi slum edge", "Morwadi", 18.6257, 73.7984, "Karanj (Indian Beech)", 7.3, 62, "CRITICAL", "SUBMITTED"),
    ("Bhosari Spine Road Plantation Audit", "Pimpri market", "Pimpri", 18.6276, 73.8015, "Gulmohar", 8.0, 73, "UNHEALTHY", "SUBMITTED"),
    ("Bhosari Spine Road Plantation Audit", "Kasarwadi station", "Kasarwadi", 18.6044, 73.8287, "Neem", 9.0, 86, "HEALTHY", "DRAFT"),
]

HEALTH_DETAIL = {
    "HEALTHY": ("GOOD", "GOOD", "GOOD", False, False),
    "MODERATE": ("FAIR", "FAIR", "GOOD", False, False),
    "UNHEALTHY": ("FAIR", "POOR", "FAIR", True, False),
    "CRITICAL": ("POOR", "POOR", "POOR", True, True),
}

HEALTH_NOTE = {
    "HEALTHY": "Full crown, no visible pests or lesions.",
    "MODERATE": "Some dieback and thinning in the crown; monitor next quarter.",
    "UNHEALTHY": "Pest damage on new growth and bark wound at the base.",
    "CRITICAL": "Extensive crown dieback with hollowing at the trunk base. Removal review recommended.",
}


def api(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    request = urllib.request.Request(BASE + path, method=method, data=data, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        payload = exc.read().decode(errors="replace")
        raise RuntimeError(f"{method} {path} -> {exc.code}: {payload[:400]}") from None


def login(email, password=PASSWORD):
    return api("POST", "/api/auth/login", {"email": email, "password": password})


def main():
    try:
        api("GET", "/api/health")
    except Exception as exc:
        print(f"Backend not reachable at {BASE}. Start it first.\n{exc}")
        return 1

    admin_token = login("admin@utc.local", os.environ.get("UTC_ADMIN_PASSWORD", "Admin@123"))["token"]
    species = {s["commonName"]: s["id"] for s in api("GET", "/api/species", token=admin_token)}
    users = api("GET", "/api/users", token=admin_token)
    users_by_email = {u["email"]: u for u in users}
    orgs = {o["name"]: o for o in api("GET", "/api/organizations", token=admin_token)}
    projects = api("GET", "/api/projects", token=admin_token)
    projects_by_key = {(p["organizationId"], p["name"]): p for p in projects}
    existing_trees = api("GET", "/api/trees?page=1&size=500", token=admin_token)["items"]
    tree_keys = {(t["projectId"], t["locationText"], t["commonName"]) for t in existing_trees}

    created = {"orgs": 0, "users": 0, "projects": 0, "trees": 0, "approved": 0}
    tokens = {}

    for org_spec in ORGS:
        org = orgs.get(org_spec["name"])
        if not org:
            org_id = api("POST", "/api/organizations", {
                "name": org_spec["name"],
                "city": org_spec["city"],
                "contactEmail": org_spec["contactEmail"],
            }, token=admin_token)["id"]
            org = {"id": org_id, "name": org_spec["name"]}
            created["orgs"] += 1
            print(f"Created organisation: {org_spec['name']}")

        for full_name, email, role in org_spec["staff"]:
            if email in users_by_email:
                continue
            api("POST", "/api/users", {
                "fullName": full_name,
                "email": email,
                "password": PASSWORD,
                "role": role,
                "organizationId": org["id"],
            }, token=admin_token)
            created["users"] += 1
            print(f"Created user: {full_name} <{email}> ({role})")

        # Re-read so newly created staff get tokens and ids.
        users = api("GET", "/api/users", token=admin_token)
        users_by_email = {u["email"]: u for u in users}
        staff = [(n, e, r, users_by_email[e]) for n, e, r in org_spec["staff"]]
        manager = next(s for s in staff if s[2] == "ORG_MANAGER")
        surveyors = [s for s in staff if s[2] == "SURVEYOR"]
        if manager[1] not in tokens:
            tokens[manager[1]] = login(manager[1])["token"]
        for surveyor in surveyors:
            if surveyor[1] not in tokens:
                tokens[surveyor[1]] = login(surveyor[1])["token"]

        for name, description, city, area, lat, lng, target in org_spec["projects"]:
            project = projects_by_key.get((org["id"], name))
            if not project:
                project_id = api("POST", "/api/projects", {
                    "organizationId": org["id"],
                    "name": name,
                    "description": description,
                    "city": city,
                    "area": area,
                    "centerLat": lat,
                    "centerLng": lng,
                    "targetTreeCount": target,
                    "status": "ACTIVE",
                }, token=admin_token)["id"]
                project = {"id": project_id, "name": name, "organizationId": org["id"], "surveyors": []}
                created["projects"] += 1
                print(f"Created project: {name}")

            assigned = {s.get("id") or s.get("surveyorId") for s in (project.get("surveyors") or [])}
            for surveyor in surveyors:
                if surveyor[3]["id"] not in assigned:
                    api("POST", f"/api/projects/{project['id']}/surveyors", {"surveyor_id": surveyor[3]["id"]}, token=admin_token)

            # Distributed surveyor attribution keeps the register honest about who walked which beat.
            rows = [t for t in TREES if t[0] == name]
            for index, (_, location, tree_area, tlat, tlng, common, height, girth, health, status) in enumerate(rows):
                species_id = species.get(common)
                if species_id is None:
                    # The register stores fuller common names such as "Amaltas (Golden Shower)".
                    species_id = next(
                        (sid for name, sid in species.items() if name.lower().startswith(common.lower())),
                        None,
                    )
                if species_id is None:
                    print(f"  ! species missing from register: {common}")
                    continue
                key = (project["id"], location, common)
                if key in tree_keys:
                    continue
                surveyor = surveyors[index % len(surveyors)]
                surveyor_token = tokens[surveyor[1]]
                leaf, branch, trunk, pest, disease = HEALTH_DETAIL[health]
                payload = {
                    "projectId": project["id"],
                    "speciesId": species_id,
                    "speciesSource": "MANUAL",
                    "city": org_spec["city"],
                    "area": tree_area,
                    "locationText": location,
                    "latitude": tlat,
                    "longitude": tlng,
                    "gpsAccuracyM": 4 + (index % 5),
                    "locationSource": "DEVICE_GPS",
                    "measurement": {
                        "heightM": height,
                        "girthCm": girth,
                        "canopyWidthM": round(2.2 + girth / 26.0, 1),
                        "multiStem": False,
                    },
                    "health": {
                        "leafCondition": leaf,
                        "branchCondition": branch,
                        "trunkCondition": trunk,
                        "pestDamage": pest,
                        "diseaseSymptoms": disease,
                        "overallCondition": health,
                        "notes": HEALTH_NOTE[health],
                    },
                    "submit": status != "DRAFT",
                }
                result = api("POST", "/api/trees", payload, token=surveyor_token)
                tree_keys.add(key)
                created["trees"] += 1
                if status == "APPROVED":
                    api("POST", f"/api/trees/{result['id']}/review", {
                        "decision": "APPROVE",
                        "comment": "Field record checked against the survey sheet.",
                    }, token=tokens[manager[1]])
                    created["approved"] += 1

    print("\nSeed complete.")
    print(f"  organisations: {created['orgs']}  users: {created['users']}  projects: {created['projects']}")
    print(f"  trees: {created['trees']} (approved: {created['approved']})")
    print(f"\nPassword for every seeded staff account: {PASSWORD}")
    for org_spec in ORGS:
        print(f"\n{org_spec['name']}")
        for full_name, email, role in org_spec["staff"]:
            print(f"  {role:<12} {full_name:<18} {email}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

from flask import Flask, request, jsonify
from flask_cors import CORS
import json
import os

app = Flask(__name__)
CORS(app)

DB = {"users": "users.json", "jobs": "job.json", "apps": "applications.json"}

def read(f):
    if not os.path.exists(f): return []
    with open(f, "r") as file: return json.load(file)

def write(f, data):
    with open(f, "w") as file: json.dump(data, file, indent=4)

@app.route("/register", methods=["POST"])
def register():
    users = read(DB["users"])
    uid = f"E{len(users)+1:03d}" if request.json["role"] == "Employer" else f"W{len(users)+1:03d}"
    user = {**request.json, "id": uid}
    users.append(user)
    write(DB["users"], users)
    return jsonify({"success": True, "user_id": uid})

@app.route("/login", methods=["POST"])
def login():
    users = read(DB["users"])
    user = next((u for u in users if u["id"] == request.json["user_id"] and u["password"] == request.json["password"]), None)
    return jsonify({"success": True, "user": user}) if user else jsonify({"success": False})

@app.route("/post_job", methods=["POST"])
def post():
    jobs = read(DB["jobs"])
    jid = f"J{len(jobs)+1:03d}"
    jobs.append({**request.json, "id": jid, "status": "Open", "assigned_to": None})
    write(DB["jobs"], jobs)
    return jsonify({"success": True, "job_id": jid})

@app.route("/get_jobs")
def get_jobs(): 
    return jsonify(read(DB["jobs"]))

@app.route("/apply", methods=["POST"])
def apply():
    apps = read(DB["apps"])
    if not any(a["job_id"] == request.json["job_id"] and a["worker_id"] == request.json["worker_id"] for a in apps):
        apps.append(request.json)
        write(DB["apps"], apps)
    return jsonify({"success": True})

@app.route("/get_all_apps/<eid>")
def ga(eid):
    jobs = [j["id"] for j in read(DB["jobs"]) if j["employer_id"] == eid]
    apps = [a for a in read(DB["apps"]) if a["job_id"] in jobs]
    return jsonify(apps)

@app.route("/assign_job", methods=["POST"])
def assign():
    jobs = read(DB["jobs"])
    job_id = request.json["job_id"]
    worker_id = request.json["worker_id"]
    
    for j in jobs:
        if j["id"] == job_id:
            j["status"] = "Assigned"
            j["assigned_to"] = worker_id
            
    write(DB["jobs"], jobs)
    
    apps = [a for a in read(DB["apps"]) if a["job_id"] != job_id]
    write(DB["apps"], apps)
    return jsonify({"success": True})

@app.route("/employer_jobs/<eid>")
def ej(eid): 
    return jsonify([j for j in read(DB["jobs"]) if j["employer_id"] == eid])

@app.route("/worker_jobs/<wid>")
def wj(wid): 
    return jsonify([j for j in read(DB["jobs"]) if j.get("assigned_to") == wid])

@app.route("/complete_job", methods=["POST"])
def complete():
    jobs = read(DB["jobs"])
    for j in jobs:
        if j["id"] == request.json["job_id"]: 
            j["status"] = "Completed"
    write(DB["jobs"], jobs)
    return jsonify({"success": True})

@app.route("/history/<eid>")
def hist(eid):
    jobs = [j for j in read(DB["jobs"]) if j["employer_id"] == eid]
    return jsonify({"posted": len(jobs), "completed": len([j for j in jobs if j["status"] == "Completed"])})

@app.route("/earnings_breakdown/<wid>")
def earnings_breakdown(wid):
    jobs = read(DB["jobs"])
    completed_jobs = [j for j in jobs if j.get("assigned_to") == wid and j["status"] == "Completed"]
    
    breakdown_data = [{"title": j["title"], "wage": int(j["wage"])} for j in completed_jobs]
    total_earnings = sum(item["wage"] for item in breakdown_data)
    
    return jsonify({
        "breakdown": breakdown_data,
        "total": total_earnings
    })

if __name__ == "__main__": 
    app.run(debug=True, port=5000)
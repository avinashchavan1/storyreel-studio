#!/usr/bin/env python3
"""Deploy the built app (dist/) to the channel's Vercel project as a production static deployment.

channel.json → infra.vercel_project (project name, also gives <name>.vercel.app), optional infra.vercel_team_id.
The Vercel token is a network secret on the cloud environment (host api.vercel.com, header Authorization);
code only sends the placeholder "proxy-injected". Fallback: environment variable VERCEL_TOKEN (when the app
offers no Network secrets section). Usage: python3 scripts/deploy_vercel.py [--no-build]
"""
import hashlib, json, os, subprocess, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "studio", "engine", "py")); import localenv; localenv.load()   # on the Mac: VERCEL_TOKEN from .env.local
API = "https://api.vercel.com"
HDR = {"Authorization": "Bearer " + (os.environ.get("VERCEL_TOKEN") or "proxy-injected")}


def call(method, path, body=None, headers=None, team=None):
    url = API + path + (("&" if "?" in path else "?") + f"teamId={team}" if team else "")
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    h = dict(HDR, **(headers or {}))
    if body is not None and not isinstance(body, bytes):
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        sys.exit(f"Vercel {method} {path}: HTTP {e.code} {e.read().decode()[:400]}")


def main():
    ch = json.load(open(os.path.join(ROOT, "channel.json")))
    infra = ch.get("infra", {})
    project = infra.get("vercel_project") or ch["id"]
    team = infra.get("vercel_team_id") or None
    if "--no-build" not in sys.argv:
        subprocess.run(["npm", "run", "build"], cwd=ROOT, check=True)
    dist = os.path.join(ROOT, "dist")
    # the routing/headers rules travel with the files (static deployment, no build on Vercel)
    vj = json.load(open(os.path.join(ROOT, "vercel.json")))
    rules = {k: vj[k] for k in ("rewrites", "headers") if k in vj}
    blobs = {"vercel.json": json.dumps(rules).encode()}
    for r, _, fs in os.walk(dist):
        for f in fs:
            p = os.path.join(r, f)
            blobs[os.path.relpath(p, dist).replace(os.sep, "/")] = open(p, "rb").read()
    files = []
    for name, data in sorted(blobs.items()):
        sha = hashlib.sha1(data).hexdigest()
        call("POST", "/v2/files", data, {"x-vercel-digest": sha, "Content-Type": "application/octet-stream"}, team)
        files.append({"file": name, "sha": sha, "size": len(data)})
    print(f"uploaded {len(files)} files")
    dep = call("POST", "/v13/deployments?skipAutoDetectionConfirmation=1", {
        "name": project, "project": project, "target": "production", "files": files,
        "projectSettings": {"framework": None, "buildCommand": None, "installCommand": None, "outputDirectory": None},
    }, team=team)
    did = dep["id"]
    for _ in range(60):
        st = call("GET", f"/v13/deployments/{did}", team=team).get("readyState")
        if st in ("READY", "ERROR", "CANCELED"):
            break
        time.sleep(4)
    print(f"deploy {did}: {st} → {ch.get('app_url')}  (this deploy: https://{dep.get('url')})")
    if st != "READY":
        sys.exit(1)


if __name__ == "__main__":
    main()

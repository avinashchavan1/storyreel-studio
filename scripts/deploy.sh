#!/usr/bin/env bash
# Build the app and deploy it. Host: channel.json → infra.app_host ("vercel" default, or "netlify").
#   vercel : scripts/deploy_vercel.py → project infra.vercel_project (token = network secret for api.vercel.com)
#   netlify: site infra.netlify_site_id (token = network secret for api.netlify.com)
# Tokens are injected by the environment proxy (Vercel fallback: env var VERCEL_TOKEN); never put them in code.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=$(python3 -c "import json;print(json.load(open('channel.json'))['infra'].get('app_host','vercel'))")
if [ "$HOST" = vercel ]; then exec python3 scripts/deploy_vercel.py "$@"; fi
SITE=$(python3 -c "import json;print(json.load(open('channel.json'))['infra']['netlify_site_id'])")
URL=$(python3 -c "import json;print(json.load(open('channel.json'))['app_url'])")
npm run build
ZIP="$(mktemp -d)/site.zip"   # portable (macOS mktemp has no --suffix)
(cd dist && python3 -c "import zipfile,os,sys; z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED); [z.write(os.path.join(r,f), os.path.relpath(os.path.join(r,f),'.')) for r,d,fs in os.walk('.') for f in fs]; z.close()" "$ZIP")
ID=$(curl -sS -X POST "https://api.netlify.com/api/v1/sites/$SITE/deploys" -H "Authorization: Bearer proxy-injected" -H "Content-Type: application/zip" --data-binary @"$ZIP" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")
for i in $(seq 1 30); do S=$(curl -sS "https://api.netlify.com/api/v1/deploys/$ID" -H "Authorization: Bearer proxy-injected" | python3 -c "import sys,json; print(json.load(sys.stdin).get('state'))"); [ "$S" = ready ] && break; sleep 4; done
rm -f "$ZIP"; echo "deploy $ID: $S → $URL"

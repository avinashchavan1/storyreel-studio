#!/usr/bin/env python3
"""The owner's reel request queue (Plan page → "Make this"), in order. Read it at the start of a session and make
these before the plan order.   python3 scripts/request_queue.py"""
import json, os, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from channel import SID, SUPA
rq = urllib.request.Request(f"{SUPA}/rest/v1/reels?select=code,title,request_note,requested_at,request_pos&series_id=eq.{SID}&stage=eq.idea&requested_at=not.is.null&order=request_pos",
                            headers={"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected")})
rows = json.load(urllib.request.urlopen(rq, timeout=30))
# idea-bank picks the owner pressed "Make this" on (Up next → the mix): status promoted, no reel yet
rq2 = urllib.request.Request(f"{SUPA}/rest/v1/ideas?select=slug,scripture,title,ref,score&source=eq.claude&status=eq.promoted&reel_id=is.null&order=updated_at",
                             headers={"apikey": os.environ.get("SUPABASE_SECRET", "proxy-injected")})
picks = json.load(urllib.request.urlopen(rq2, timeout=30))
for p in picks: print(f"PICK  {p['scripture']}: {p['title']}  [{p.get('ref') or ''}]  ({p['slug']})")
if not rows: print("Request queue is empty: follow the plan order." if not picks else "(no plan reels requested)"); sys.exit()
for i, r in enumerate(rows, 1): print(f"{i}. {r['code']}  {r['title']}" + (f"   (note: {r['request_note']})" if r.get("request_note") else ""))

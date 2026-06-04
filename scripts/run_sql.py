#!/usr/bin/env python3
"""Run a SQL file via Supabase Management API."""
import os, sys, json, urllib.request, urllib.error

PAT = os.environ.get('SUPABASE_PAT')
URL = os.environ.get('SUPABASE_URL')

required = ['SUPABASE_URL', 'SUPABASE_PAT']
missing = [v for v in required if not os.environ.get(v)]
if missing:
    raise EnvironmentError(
        f"Missing env vars: {', '.join(missing)}\n"
        f"Copy scripts/.env.example -> scripts/.env and fill it"
    )
REF = URL.replace('https://','').replace('.supabase.co','')

def run_query(sql: str):
    data = json.dumps({"query": sql}).encode()
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{REF}/database/query",
        data=data,
        headers={
            'Authorization': f'Bearer {PAT}',
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 minilit-setup'
        },
        method='POST'
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            return resp.status, resp.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

if __name__ == '__main__':
    path = sys.argv[1]
    sql = open(path).read()
    status, body = run_query(sql)
    print(f"[{path}] {status}")
    if len(body) > 2000:
        print(body[:1500], '...', body[-300:])
    else:
        print(body)
    if status >= 400:
        sys.exit(1)

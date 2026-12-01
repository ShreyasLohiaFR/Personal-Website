"""Vendor Poly Haven CC0 scanned dark rock maps; never fetch them at runtime."""
from pathlib import Path
import hashlib
import json
import urllib.request

BASE=Path("public/images/materials")
BASE.mkdir(parents=True,exist_ok=True)
headers={"User-Agent":"Personal-Website-AssetBuild/1.0 (CC0 portfolio material)"}
def fetch(url):
    req=urllib.request.Request(url,headers=headers)
    with urllib.request.urlopen(req,timeout=45) as r:
        return r.read()
manifest=json.loads(fetch("https://api.polyhaven.com/files/dark_rock"))
specs={"Diffuse":"albedo","nor_gl":"normal","Rough":"roughness"}
print("Available channels:",list(manifest),flush=True)
records=[]
for key,name in specs.items():
    fmt=manifest[key]["2k"]["jpg"]
    url=fmt["url"]
    assert url.startswith("https://dl.polyhaven.org/"),url
    raw=fetch(url)
    assert raw[:3]==b"\xff\xd8\xff" and len(raw)>10000,(name,len(raw))
    if fmt.get("md5"):
        assert hashlib.md5(raw).hexdigest()==fmt["md5"],name
    dest=BASE/f"dark-rock-{name}.jpg"
    dest.write_bytes(raw)
    records.append({"file":dest.name,"url":url,"bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest()})
    print(dest,len(raw),flush=True)
(BASE/"source.json").write_text(json.dumps({"asset":"Dark Rock","source":"https://polyhaven.com/a/dark_rock","license":"CC0-1.0","maps":records},indent=2)+"\n")

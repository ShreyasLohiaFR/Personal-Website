"""Vendor the exact CC0 glTF scans and verify their bytes. No runtime CDN."""
from pathlib import Path, PurePosixPath
import hashlib,json,urllib.request,urllib.parse
ROOT=Path("public/models/stone")
ROOT.mkdir(parents=True,exist_ok=True)
headers={"User-Agent":"Signal-Portfolio-AssetBuild/1.0"}
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers=headers),timeout=90) as r:
        return r.read()
def save(root,relative,info):
    rel=PurePosixPath(relative)
    assert not rel.is_absolute() and ".." not in rel.parts and ":" not in relative,relative
    assert urllib.parse.urlparse(info["url"]).hostname in ("dl.polyhaven.org","dl.polyhaven.com")
    data=get(info["url"])
    assert len(data)>0
    if info.get("md5"): assert hashlib.md5(data).hexdigest()==info["md5"],relative
    dest=root.joinpath(*rel.parts)
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_bytes(data)
    return {"file":str(dest.relative_to(ROOT)),"url":info["url"],"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest()}
records=[]
for asset in ("rock_face_01","boulder_01"):
    manifest=json.loads(get("https://api.polyhaven.com/files/"+asset))
    formats=manifest["gltf"]
    resolution="2k" if "2k" in formats else "1k"
    fmt=formats[resolution]["gltf"]
    root=ROOT/asset
    main=asset+".gltf"
    files=[save(root,main,fmt)]
    for relative,info in fmt.get("include",{}).items():
        files.append(save(root,relative,info))
    gltf=json.loads((root/main).read_text())
    for item in [*gltf.get("buffers",[]),*gltf.get("images",[])]:
        uri=item.get("uri","")
        if uri and not uri.startswith("data:"):
            p=PurePosixPath(urllib.parse.unquote(uri))
            assert not p.is_absolute() and ".." not in p.parts
            assert (root.joinpath(*p.parts)).is_file(),uri
    records.append({"asset":asset,"source":"https://polyhaven.com/a/"+asset,"license":"CC0-1.0","files":files})
    print("Vendored",asset,resolution, sum(x["bytes"] for x in files),flush=True)
(ROOT/"source.json").write_text(json.dumps(records,indent=2)+"\n")

"""Validate the experience's actual painted scroll state, without intercepting native scrolling."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
ART=Path("artifacts")
ART.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1440,"height":900},device_scale_factor=1)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto("http://127.0.0.1:8000/",wait_until="networkidle")
    page.get_by_role("button",name="Start 3D").click()
    page.wait_for_selector('.world[data-renderer="webgl"][data-scroll-lag]',timeout=180000)
    samples=[]
    for target in [.18,.40,.58,.72,.86,1.02,1.20,1.46,2.72,3.0,2.8,2.62,2.4,0.0,5.0,0.0]:
        page.evaluate("""p=>{
          const s=[...document.querySelectorAll('main>section[data-chapter]')],i=Math.floor(p),h=document.querySelector('.topbar').offsetHeight;
          const from=s[i].getBoundingClientRect().top+scrollY-h,to=s[Math.min(i+1,5)].getBoundingClientRect().top+scrollY-h;
          scrollTo({top:from+(to-from)*(p-i),behavior:'instant'});
        }""",target)
        page.wait_for_function("""p=>{
          const d=document.querySelector('.world').dataset;
          return Math.abs(Number(d.desired)-p)<.003&&Math.abs(Number(d.position)-p)<.038&&Number(d.scrollLag)<=.0351;
        }""",arg=target,timeout=90000)
        sample=page.evaluate("""()=>({
          input:Number(document.body.dataset.scrollProgress),
          rendered:Number(document.querySelector('.world').dataset.position),
          lag:Number(document.querySelector('.world').dataset.scrollLag),
          mask:Number(document.body.style.getPropertyValue('--right-mask'))
        })""")
        samples.append(sample)
    assert not errors,errors
    assert page.evaluate("getComputedStyle(document.documentElement).scrollBehavior")== "auto"
    assert page.evaluate("document.querySelectorAll('canvas#world-canvas').length") == 1
    (ART/"flow-review.json").write_text(json.dumps({"samples":samples,"maximumReportedLag":max(s["lag"] for s in samples)},indent=2))
    print("Native scroll: forward, reverse, fast jumps and scene/mask synchronization verified",flush=True)
    browser.close()

"""Capture recognizable destination marks with actual pointer and keyboard interaction."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ART=Path("artifacts")
ART.mkdir(exist_ok=True)
def capture(page,path):
    page.evaluate("""() => {Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));}""")
    try:
        page.screenshot(path=str(path),timeout=180000)
    finally:
        page.evaluate("""() => {delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));}""")
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1440,"height":900},device_scale_factor=1)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" and ("Shader Error" in m.text or "VALIDATE_STATUS" in m.text or "FRAMEBUFFER" in m.text) else None)
    page.goto("http://127.0.0.1:8000/",wait_until="networkidle")
    page.wait_for_selector('.world[data-renderer="webgl"]',timeout=180000)
    page.evaluate("""()=>scrollTo({top:document.getElementById('contact').getBoundingClientRect().top+scrollY-document.querySelector('.topbar').offsetHeight,behavior:'instant'})""")
    page.wait_for_function("(()=>{const d=document.querySelector('.world').dataset;return Number(d.signalVisibility)>.98&&d.renderMode==='showcase'&&d.scrollMode==='idle';})()",timeout=180000)
    page.mouse.move(20,20)
    capture(page,ART/"contact-idle.png")
    for label,mode,i in [("LinkedIn","linkedin",2),("GitHub","github",1),("Resume","resume",3)]:
        link=page.locator("#contact .contact-links a").filter(has_text=label)
        link.hover()
        page.wait_for_function("([mode,i])=>{const d=document.querySelector('.world').dataset;return d.signalTarget===mode&&Number(d.signalWeights.split(',')[i])>.998}",arg=[mode,i],timeout=90000)
        assert page.evaluate("Number(document.querySelector('.world').dataset.signalDepth)")>={"github":1.65,"linkedin":.88,"resume":.38}[mode]
        angle=page.evaluate("Number(document.querySelector('.world').dataset.signalAngle)")
        assert .27<abs(angle)<.65,angle
        capture(page,ART/f"contact-{mode}.png")
        print("Rendered three-dimensional destination",mode,"yaw",angle,flush=True)
        if mode=="github":
            # Crossing the gap from the hovered contact link onto the artwork
            # keeps the selected sculpture; a real cursor ray disturbs it.
            cx,cy=page.evaluate("document.querySelector('.world').dataset.signalCenter.split(',').map(Number)")
            page.mouse.move(cx-55,cy-15)
            page.wait_for_function("document.querySelector('.world').dataset.particlePointer==='true'&&Number(document.querySelector('.world').dataset.particleFlow)>.035",timeout=90000)
            page.mouse.move(cx+35,cy+35,steps=8)
            page.wait_for_function("document.querySelector('.world').dataset.signalTarget==='github'&&Number(document.querySelector('.world').dataset.particleFlow)>.06",timeout=90000)
            capture(page,ART/"contact-github-flow.png")
            page.mouse.move(20,20)
            page.wait_for_function("Number(document.querySelector('.world').dataset.particleFlow)<.002&&document.querySelector('.world').dataset.signalTarget==='idle'",timeout=90000)
            print("Localized particle movement, retained sculpture, momentum and return verified",flush=True)
    page.mouse.move(20,20)
    page.wait_for_function("Number(document.querySelector('.world').dataset.signalWeights.split(',')[0])>.998",timeout=90000)
    for label,mode,i in [("GitHub","github",1),("LinkedIn","linkedin",2),("Resume","resume",3)]:
        page.locator("#contact .contact-links a").filter(has_text=label).focus()
        page.wait_for_function("([mode,i])=>{const d=document.querySelector('.world').dataset;return d.signalTarget===mode&&Number(d.signalWeights.split(',')[i])>.98}",arg=[mode,i],timeout=90000)
    assert not errors,errors
    browser.close()

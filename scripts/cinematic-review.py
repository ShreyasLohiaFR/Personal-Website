"""Capture the original sculpture and project compositions with HDR finishing."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ART=Path("artifacts")
ART.mkdir(exist_ok=True)
CHAPTERS=["arrival","work","nexus","fintrack","about","contact"]

def capture(page,path):
    # Hold the already-rendered frame for the screenshot. The actual page
    # renderer observes document.hidden to suspend its continuous loop; this
    # test-only override changes no geometry, light, quality or canvas pixels.
    page.evaluate("""() => {
        Object.defineProperty(document,'hidden',{configurable:true,value:true});
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    try:
        page.screenshot(path=str(path),timeout=180000)
    finally:
        page.evaluate("""() => {
            delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
        }""")

with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1440,"height":900},device_scale_factor=1)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" and ("Shader Error" in m.text or "VALIDATE_STATUS" in m.text or "FRAMEBUFFER" in m.text) else None)
    page.goto("http://127.0.0.1:8000/",wait_until="networkidle")
    page.wait_for_selector('.world[data-renderer="webgl"][data-rock-material="scanned"][data-cinematic="hdr"]',timeout=180000)
    page.wait_for_selector(".world-fallback",state="hidden",timeout=180000)
    page.mouse.move(20,20)
    for index,chapter in enumerate(CHAPTERS):
        page.evaluate("""id=>{const s=document.getElementById(id);scrollTo({top:s.getBoundingClientRect().top+scrollY-document.querySelector('.topbar').offsetHeight,behavior:'instant'});}""",chapter)
        page.wait_for_function("i=>{const d=document.querySelector('.world').dataset;return Math.abs(Number(d.position)-i)<.012&&d.renderMode==='showcase'&&d.scrollMode==='idle';}",arg=index,timeout=180000)
        capture(page,ART/f"cinematic-{index+1:02}-{chapter}.png")
        print("Rendered",chapter,flush=True)
    for progress in [.68,1.69,2.60,2.66,2.725,2.79,2.87,3.74,4.70]:
        page.evaluate("""p=>{const s=[...document.querySelectorAll('main>section[data-chapter]')],i=Math.floor(p),h=document.querySelector('.topbar').offsetHeight,a=s[i].getBoundingClientRect().top+scrollY-h,b=s[i+1].getBoundingClientRect().top+scrollY-h;scrollTo({top:a+(b-a)*(p-i),behavior:'instant'});}""",progress)
        page.wait_for_function("p=>{const d=document.querySelector('.world').dataset;return Math.abs(Number(d.position)-p)<.015&&d.renderMode==='showcase'&&d.scrollMode==='idle';}",arg=progress,timeout=180000)
        capture(page,ART/f"interlude-{progress:.3f}.png")
        print("Rendered interlude",progress,flush=True)
    assert not errors,errors
    page.close()
    # Review the reading layouts independently of the GPU and the authored poses.
    for width,height in [(1440,900),(390,844),(320,780)]:
        reading=browser.new_page(viewport={"width":width,"height":height},device_scale_factor=1,reduced_motion="reduce")
        reading.goto("http://127.0.0.1:8000/",wait_until="networkidle")
        reading.evaluate("document.fonts.ready")
        assert reading.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),f"Horizontal overflow at {width}"
        reading.screenshot(path=str(ART/f"editorial-reading-{width}.png"),timeout=90000)
        for chapter in ["nexus","fintrack","about"]:
            reading.locator("#"+chapter).scroll_into_view_if_needed()
            reading.screenshot(path=str(ART/f"editorial-{chapter}-{width}.png"),timeout=90000)
        reading.goto("http://127.0.0.1:8000/overview.html",wait_until="networkidle")
        assert reading.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),f"Overview overflow at {width}"
        reading.screenshot(path=str(ART/f"editorial-overview-{width}.png"),timeout=90000)
        reading.close()
    browser.close()

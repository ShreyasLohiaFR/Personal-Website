"""Capture the homepage artwork without any UI, selection or pointer state."""
from pathlib import Path
import base64
import hashlib
import sys
from playwright.sync_api import sync_playwright

ART=Path("artifacts")
ART.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1440,"height":900},device_scale_factor=1)
    page.goto("http://127.0.0.1:8000/",wait_until="networkidle")
    page.get_by_role("button",name="Start 3D").click()
    page.wait_for_selector('.world[data-renderer="webgl"]',timeout=30000)
    page.wait_for_selector(".world-fallback",state="hidden",timeout=30000)
    page.mouse.move(20,20)
    page.keyboard.press("Escape")
    page.wait_for_function("""() => {
      const d=document.querySelector('.world').dataset;
      return d.position==='0.000' && !d.activePart &&
        Object.values(JSON.parse(d.partStrengths||'{}')).every(v=>v===0) &&
        d.pixelRatio===d.nativePixelRatio;
    }""",timeout=30000)
    page.add_style_tag(content="main,.topbar,.view-tools,.site-footer,.world-vignette,.model-hint,.skip {visibility:hidden !important;}")
    assert page.locator(".model-hint").is_hidden()
    assert page.locator(".world").get_attribute("data-active-part")==""
    raw=page.screenshot(type="jpeg",quality=76,animations="disabled")
    (ART/"clean-poster.jpg").write_bytes(raw)
    page.screenshot(path=str(ART/"clean-poster.png"))
    if "--emit-base64" in sys.argv:
        print("POSTER_SIZE "+str(len(raw)),flush=True)
        print("POSTER_SHA "+hashlib.sha256(raw).hexdigest(),flush=True)
        data=base64.b64encode(raw).decode("ascii")
        for i in range(0,len(data),1500):
            print("POSTER_CHUNK "+str(i//1500)+" "+data[i:i+1500],flush=True)
    browser.close()

"""Capture the original sculpture and project compositions with HDR finishing."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ART=Path("artifacts")
ART.mkdir(exist_ok=True)
CHAPTERS=["arrival","work","nexus","fintrack","about","contact"]
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1440,"height":900},device_scale_factor=1)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" and ("Shader Error" in m.text or "VALIDATE_STATUS" in m.text or "FRAMEBUFFER" in m.text) else None)
    page.goto("http://127.0.0.1:8000/",wait_until="networkidle")
    page.get_by_role("button",name="Start 3D").click()
    page.wait_for_selector('.world[data-renderer="webgl"][data-rock-material="scanned"][data-cinematic="hdr"]',timeout=60000)
    page.wait_for_selector(".world-fallback",state="hidden",timeout=60000)
    page.mouse.move(20,20)
    for index,chapter in enumerate(CHAPTERS):
        page.evaluate("""id=>{const s=document.getElementById(id);scrollTo({top:s.getBoundingClientRect().top+scrollY-document.querySelector('.topbar').offsetHeight,behavior:'instant'});}""",chapter)
        page.wait_for_function("i=>Math.abs(Number(document.querySelector('.world').dataset.position)-i)<.012",arg=index,timeout=60000)
        page.screenshot(path=str(ART/f"cinematic-{index+1:02}-{chapter}.png"))
        print("Rendered",chapter,flush=True)
    assert not errors,errors
    browser.close()

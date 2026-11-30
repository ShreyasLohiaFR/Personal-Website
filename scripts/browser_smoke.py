"""Verify the studio homepage, including real WebGL and accessible fallbacks."""
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8000/"
Path("artifacts").mkdir(exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL, wait_until="networkidle")
    page.wait_for_selector('.relay-stage[data-renderer="webgl"]', timeout=20000)
    assert page.locator("#relay-canvas").is_visible()
    assert not page.locator(".relay-fallback").is_visible()
    assert page.locator("#relay-canvas").evaluate("canvas => canvas.width > 500 && canvas.height > 400")
    assert page.locator("h1").inner_text().split() == ["Systems.", "In", "motion."]
    page.get_by_role("button", name="Pause motion").click()
    assert page.get_by_role("button", name="Play motion").get_attribute("aria-pressed") == "true"
    page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
    page.screenshot(path="artifacts/desktop-hero.png", animations="disabled")
    page.get_by_role("button", name="Run six jobs").click()
    page.wait_for_function("document.querySelector('#model-status').textContent.includes('6 of 6')", timeout=12000)
    page.get_by_role("button", name="Reset").click()
    assert "Ready." in page.locator("#model-status").inner_text()
    page.locator(".product-shot img").scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('.product-shot img').naturalWidth > 0")
    page.locator("#top").scroll_into_view_if_needed()
    page.screenshot(path="artifacts/desktop.png", full_page=True, animations="disabled")

    page.set_viewport_size({"width": 375, "height": 812})
    page.emulate_media(reduced_motion="reduce")
    page.reload(wait_until="networkidle")
    page.wait_for_selector('.relay-stage[data-renderer="webgl"]', timeout=20000)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert page.get_by_role("button", name="Play motion").is_visible()
    page.get_by_role("button", name="Run six jobs").click()
    assert "6 of 6" in page.locator("#model-status").inner_text()
    page.locator("#top").scroll_into_view_if_needed()
    page.screenshot(path="artifacts/mobile.png", full_page=True, animations="disabled")
    page.goto(URL + "resume.html")
    assert page.locator("h1").is_visible()
    assert not errors, errors

    fallback = browser.new_page(java_script_enabled=False)
    fallback.goto(URL)
    assert fallback.locator(".relay-fallback").is_visible()
    assert fallback.get_by_role("link", name="View résumé").first.is_visible()
    fallback.screenshot(path="artifacts/no-js.png", full_page=True)

    no_gpu = browser.new_page()
    no_gpu.add_init_script("""const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
          return type.startsWith('webgl') ? null : getContext.call(this, type, ...args);
        };""")
    no_gpu.goto(URL, wait_until="networkidle")
    assert no_gpu.locator(".relay-fallback").is_visible()
    assert no_gpu.locator("#relay-canvas").is_hidden()
    assert no_gpu.get_by_role("link", name="View résumé").first.is_visible()
    browser.close()

print("Chromium: WebGL scene, pause, project simulation, real image, responsive layout, reduced motion, résumé and fallbacks passed.")

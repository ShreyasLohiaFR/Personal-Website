"""Exercise the portfolio as a recruiter would, with and without WebGL."""
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8000/"
Path("artifacts").mkdir(exist_ok=True)

def check_width(page, width, height):
    page.set_viewport_size({"width": width, "height": height})
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), width
    assert page.locator("h1").is_visible()

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL, wait_until="networkidle")
    page.wait_for_selector('.board-stage[data-renderer="webgl"]', timeout=20000)
    assert page.locator("#atlas-canvas").is_visible()
    assert page.locator(".board-fallback").is_hidden()
    assert page.locator("h1").inner_text().split() == ["Shreyas", "Lohia."]
    assert page.get_by_role("link", name="View resume").get_attribute("href") == "resume.pdf"
    page.get_by_role("button", name="Pause motion").click()
    assert page.get_by_role("button", name="Play motion").get_attribute("aria-pressed") == "true"
    page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
    page.screenshot(path="artifacts/desktop-hero.png", animations="disabled")
    page.get_by_role("link", name="Work", exact=True).click()
    page.wait_for_function("document.querySelector('nav a[href=\"#work\"]').getAttribute('aria-current') === 'location'")
    detail = page.locator("#nexus details")
    detail.locator("summary").focus()
    page.keyboard.press("Enter")
    assert detail.get_attribute("open") is not None
    assert page.get_by_text("522.44 jobs/s", exact=False).is_visible()
    detail.locator("summary").click()
    page.get_by_role("button", name="Run six jobs").click()
    page.wait_for_function("document.querySelector('#model-status').textContent.includes('6 of 6')", timeout=12000)
    assert page.locator("#done-count").inner_text() == "6"
    page.get_by_role("button", name="Reset").click()
    assert page.locator("#done-count").inner_text() == "0"
    page.locator(".product img").scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('.product img').naturalWidth > 0")
    page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
    page.screenshot(path="artifacts/desktop.png", full_page=True, animations="disabled")

    page.emulate_media(reduced_motion="reduce")
    assert page.get_by_role("button", name="Play motion").is_visible()
    for width in (1024, 768, 390, 375, 320):
        check_width(page, width, 900)
    check_width(page, 390, 844)
    page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
    page.screenshot(path="artifacts/mobile-hero.png", animations="disabled")
    page.screenshot(path="artifacts/mobile.png", full_page=True, animations="disabled")
    page.get_by_role("button", name="Run six jobs").click()
    assert page.locator("#done-count").inner_text() == "6"
    page.goto(URL + "resume.html")
    assert page.locator("h1").is_visible()
    assert page.get_by_role("link", name="Open / print PDF").get_attribute("href") == "resume.pdf"
    assert page.get_by_role("link", name="Download PDF").get_attribute("download") == "Shreyas_Lohia_Resume.pdf"
    response = page.request.get(URL + "resume.pdf")
    assert response.ok
    assert response.headers["content-type"].startswith("application/pdf")
    assert response.body().startswith(b"%PDF-")
    assert not errors, errors

    fallback = browser.new_page(java_script_enabled=False)
    fallback.goto(URL)
    assert fallback.locator(".board-fallback").is_visible()
    assert fallback.get_by_role("link", name="View resume").is_visible()
    assert fallback.locator("#lab-controls").is_hidden()
    fallback.locator("#nexus summary").click()
    assert fallback.locator("#nexus details").get_attribute("open") is not None
    fallback.screenshot(path="artifacts/no-js.png", full_page=True)

    no_gpu = browser.new_page()
    no_gpu.add_init_script("""const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
          return type.startsWith('webgl') ? null : getContext.call(this, type, ...args);
        };""")
    no_gpu.goto(URL, wait_until="networkidle")
    assert no_gpu.locator(".board-fallback").is_visible()
    assert no_gpu.locator("#atlas-canvas").is_hidden()
    assert no_gpu.get_by_role("link", name="View resume").is_visible()
    browser.close()

print("Chromium: WebGL, navigation, queue, keyboard, 320–1440px layout, motion preferences, screenshot and resume checks passed.")

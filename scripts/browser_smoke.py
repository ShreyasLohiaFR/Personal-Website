"""Smoke-test the static site using a real Chromium instance."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("http://127.0.0.1:8000/", wait_until="networkidle")
    assert page.locator("#system-canvas").is_visible()
    assert page.locator("#run-jobs").is_visible()
    assert page.locator("h1").inner_text() == "Building systems\nthat work."
    # Sample the actual canvas: it should contain more than just a background.
    colors = page.locator("#system-canvas").evaluate("""canvas => {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set();
      for (let i = 0; i < pixels.length; i += 64) {
        colors.add(pixels[i] + ',' + pixels[i+1] + ',' + pixels[i+2]);
      }
      return colors.size;
    }""")
    assert colors > 20, colors
    page.get_by_role("button", name="Run six jobs").click()
    page.wait_for_function("document.querySelector('#model-status').textContent.includes('6 of 6')", timeout=12000)
    page.get_by_role("button", name="Reset").click()
    assert "Ready." in page.locator("#model-status").inner_text()
    Path("artifacts").mkdir(exist_ok=True)
    page.screenshot(path="artifacts/desktop.png", full_page=True)
    page.set_viewport_size({"width": 375, "height": 812})
    page.reload(wait_until="networkidle")
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert page.locator("#system-canvas").is_visible()
    page.screenshot(path="artifacts/mobile.png", full_page=True)
    page.emulate_media(reduced_motion="reduce")
    page.get_by_role("button", name="Run six jobs").click()
    assert "6 of 6" in page.locator("#model-status").inner_text()
    page.goto("http://127.0.0.1:8000/resume.html")
    assert page.locator("h1").is_visible()
    assert not errors, errors
    fallback = browser.new_page(java_script_enabled=False)
    fallback.goto("http://127.0.0.1:8000/")
    assert fallback.locator(".scene-fallback").is_visible()
    assert fallback.get_by_role("link", name="View résumé").first.is_visible()
    browser.close()
print("Chromium: simulation, fallback, mobile layout, reduced motion and résumé passed.")

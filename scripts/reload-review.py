"""Verify reload-to-top on every actual HTML page and preserve deep links."""
from playwright.sync_api import sync_playwright

URL="http://127.0.0.1:8000/"
PAGES=["","overview.html","projects/nexus.html","projects/fintrack.html","resume.html"]

def reload_document(page):
    # A fragment navigation can be mistaken for a document reload by the
    # Firefox automation protocol. Invoke the browser's Location.reload()
    # and require a NEW JavaScript document, not merely a URL event.
    page.evaluate("""() => {
        window.__reloadProbe = true;
        setTimeout(() => location.reload(), 0);
    }""")
    page.wait_for_function("window.__reloadProbe !== true",timeout=30000)
    page.wait_for_load_state("load")
    page.wait_for_function("document.readyState === 'complete'")

with sync_playwright() as p:
    for engine in [p.chromium,p.firefox,p.webkit]:
        browser=engine.launch()
        page=browser.new_page(viewport={"width":390,"height":600},reduced_motion="reduce")
        for route in PAGES:
            page.goto(URL+route,wait_until="load")
            page.evaluate("scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})")
            page.wait_for_function("scrollY>0 || document.documentElement.scrollHeight<=innerHeight")
            reload_document(page)
            page.wait_for_function("scrollY===0 && scrollX===0")
            # Wait through restoration and late layout/paint, not just first paint.
            page.wait_for_timeout(250)
            assert page.evaluate("scrollY") == 0,(engine.name,route)
        # Use a new page to isolate fragment navigation from the embedded PDF viewer.
        page.close()
        page=browser.new_page(viewport={"width":390,"height":600},reduced_motion="reduce")
        page.goto(URL+"#contact",wait_until="load")
        page.wait_for_function("scrollY>100 && location.hash==='#contact'")
        reload_document(page)
        try:
            page.wait_for_function("scrollY===0 && location.hash===''")
        except Exception:
            print(engine.name, page.evaluate("()=>({y:scrollY,hash:location.hash,type:performance.getEntriesByType('navigation')[0]?.type,legacy:performance.navigation?.type})"),flush=True)
            raise
        page.wait_for_timeout(250)
        assert page.evaluate("scrollY") == 0
        page.locator('footer a[href="#arrival"]').evaluate("a=>a.click()")
        page.wait_for_function("location.hash==='#arrival'")
        print(engine.name,": reload-to-top on all five pages and fresh deep-link navigation passed",flush=True)
        browser.close()

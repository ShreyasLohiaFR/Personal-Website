"""Exercise the immersive route and independent recruiter pages."""
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8000/"
ART = Path("artifacts")
ART.mkdir(exist_ok=True)
CHAPTERS = ["arrival", "work", "nexus", "fintrack", "about", "contact"]

def capture(page, **kwargs):
    # Hold the completed WebGL frame only while collecting a screenshot.
    # Real interaction, motion, and the pre/post-capture assertions are unchanged.
    active = page.evaluate("!!document.querySelector('.world[data-renderer=webgl]')")
    if active:
        page.evaluate("""() => {
            Object.defineProperty(document,'hidden',{configurable:true,value:true});
            document.dispatchEvent(new Event('visibilitychange'));
        }""")
    try:
        page.screenshot(timeout=180000, **kwargs)
    finally:
        if active:
            page.evaluate("""() => {
                delete document.hidden;
                document.dispatchEvent(new Event('visibilitychange'));
            }""")

def width_ok(page, width, height):
    page.set_viewport_size({"width": width, "height": height})
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), (width, page.evaluate("""() => Array.from(document.querySelectorAll('main *')).filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,10).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right])"""))

def go_chapter(page, index):
    page.evaluate("""id => {
        const section = document.getElementById(id);
        const top = section.getBoundingClientRect().top + scrollY - document.querySelector('.topbar').offsetHeight;
        scrollTo({top, behavior: 'instant'});
        document.dispatchEvent(new CustomEvent('path:navigate',{detail:Number(section.dataset.chapter)}));
    }""", CHAPTERS[index])
    # Wait for the actual rendered scene and native document copy together.
    page.wait_for_function("""index => {
        const d=document.querySelector('.world').dataset;
        const section=document.querySelector('main > section[data-chapter="'+index+'"]');
        const opacity=Number(getComputedStyle(section.querySelector('.copy')).opacity);
        return Math.abs(Number(d.position)-index)<.003 &&
          Math.abs(Number(d.desired)-index)<.003 &&
          Number(document.body.dataset.chapter)===index && opacity>.98 && d.renderMode==='showcase' && d.scrollMode==='idle';
    }""",arg=index,timeout=90000)

def go_fraction(page, progress):
    page.evaluate("""p => {
        const sections = Array.from(document.querySelectorAll('main > section[data-chapter]'));
        const header = document.querySelector('.topbar').offsetHeight;
        const a = Math.floor(p), b = Math.min(a + 1, sections.length - 1);
        const from = sections[a].getBoundingClientRect().top + scrollY - header;
        const to = sections[b].getBoundingClientRect().top + scrollY - header;
        scrollTo({top: from + (to - from) * (p - a), behavior: 'instant'});
    }""", progress)
    try:
        page.wait_for_function("""p => {const d=document.querySelector('.world').dataset;return Math.abs(Number(d.position)-p)<.018&&d.renderMode==='showcase'&&d.scrollMode==='idle';}""",
                               arg=progress, timeout=90000)
    except Exception:
        print("Transition stalled:", progress, page.evaluate("""() => ({
            scroll: scrollY, position: document.querySelector('.world').dataset.position,
            desired: document.querySelector('.world').dataset.desired,
            starts: [...document.querySelectorAll('main > section[data-chapter]')].map(s=>s.getBoundingClientRect().top+scrollY-document.querySelector('.topbar').offsetHeight)
        })"""), flush=True)
        raise
    return [float(v) for v in page.locator(".world").get_attribute("data-form").split(",")]

def audit(page):
    axe = Path("node_modules/axe-core/axe.min.js")
    if not axe.exists():
        return
    page.add_script_tag(path=str(axe))
    result = page.evaluate("async () => (await axe.run()).violations.map(v => ({id: v.id, impact: v.impact, nodes: v.nodes.map(n => n.target)}))")
    print("Accessibility:", result)
    assert not [item for item in result if item["impact"] in ("critical", "serious")], result

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" and ("Shader Error" in msg.text or "VALIDATE_STATUS" in msg.text or "THREE.WebGLProgram" in msg.text) else None)
    # Verify the initial artwork independently of GPU startup timing.
    startup = browser.new_page(viewport={"width":1440,"height":900}, device_scale_factor=1)
    startup.route("**/journey.mjs", lambda route: route.abort())
    startup.goto(URL, wait_until="networkidle")
    assert startup.locator("#world-canvas").is_hidden()
    assert startup.locator(".world-fallback").is_visible()
    assert 'rendered-startup.svg' in startup.locator('.world-fallback').evaluate('el => getComputedStyle(el).backgroundImage')
    assert startup.evaluate("""async () => {const img=new Image();img.src='images/rendered-startup.svg';await img.decode();return img.naturalWidth===1440&&img.naturalHeight===900;}""")
    capture(startup, path=str(ART / "desktop-startup.png"))
    startup.close()
    # Normal navigation must initialize the renderer without any user gesture.
    page.goto(URL, wait_until="domcontentloaded")
    page.wait_for_selector('.world[data-renderer="webgl"]', timeout=90000)
    page.wait_for_selector("#world-canvas", state="visible", timeout=90000)
    page.wait_for_selector(".world-fallback", state="hidden", timeout=90000)
    assert page.locator(".world").get_attribute("data-environment-build") == "worker"
    assert page.locator(".world").get_attribute("data-foundry-build") == "worker"
    print("Foundry preparation:",page.locator(".world").get_attribute("data-foundry-ready-ms"),"ms",flush=True)
    print("Environment startup:",page.locator(".world").get_attribute("data-environment-ready-ms"),"ms; total scene:",page.locator(".world").get_attribute("data-scene-build-ms"),"ms",flush=True)
    initial_angle=page.evaluate("Number(document.querySelector('.world').dataset.turbineAngle)")
    page.wait_for_function("a=>Math.abs(Number(document.querySelector('.world').dataset.turbineAngle)-a)>.025",arg=initial_angle,timeout=90000)
    assert float(page.locator(".world").get_attribute("data-turbine-speed"))>0
    # A readout tracks the real motor while the structural housing stays seated.
    initial_optical=page.evaluate("Number(document.querySelector('.world').dataset.opticalAngle)")
    page.wait_for_function("a=>Math.abs(Number(document.querySelector('.world').dataset.opticalAngle)-a)>.012",arg=initial_optical,timeout=90000)
    assert page.evaluate("()=>{const d=document.querySelector('.world').dataset;return d.encoderAngle===d.turbineAngle && Number(d.actuatorStroke)===0 && Math.abs(Number(d.carrierAngle)-Number(d.turbineAngle)/3)<.0002;}")
    assert "Shreyas" in page.locator("h1").inner_text()
    assert page.get_by_role("link", name="View resume").get_attribute("href") == "resume.pdf"
    assert page.locator("#world-canvas").count() == 1
    assert page.locator("main > section[data-chapter]").count() == 6
    assert page.locator(".scene-label, .chapter-foot, .chapter-rail").count() == 0
    assert page.locator("#arrival").evaluate("el => getComputedStyle(el).backgroundImage") == "none"
    assert page.locator("#about .about-stack").count() == 1
    assert page.locator("#contact a[href*='leetcode.com']").count() == 0
    page.evaluate("document.fonts.ready")
    page.locator(".project-index").scroll_into_view_if_needed()
    page.wait_for_function("Array.from(document.querySelectorAll('.project-index img')).every(img => img.naturalWidth > 0)")
    go_chapter(page, 0)
    for index, name in enumerate(CHAPTERS):
        go_chapter(page, index)
        assert page.locator(f'#{name} h1, #{name} h2').is_visible()
        assert float(page.locator(f'#{name} .copy').evaluate('el => getComputedStyle(el).opacity')) > .98
        assert page.locator("body").get_attribute("data-chapter") == str(index)
        form = [float(v) for v in page.locator(".world").get_attribute("data-form").split(",")]
        assert abs(form[1] - (1 if index == 2 else 0)) < .03
        assert abs(form[2] - (1 if index == 3 else 0)) < .03
        if index == 2:
            fan_angles=page.locator(".world").get_attribute("data-fan-angles")
            assert fan_angles and len(fan_angles.split(","))==2
            page.wait_for_function("old=>document.querySelector('.world').dataset.fanAngles!==old",arg=fan_angles,timeout=90000)
        capture(page, path=str(ART / f"desktop-{index + 1:02}-{name}.png"), animations="disabled")
    # The closing artwork responds to keyboard focus without changing hrefs.
    go_chapter(page, 5)
    page.wait_for_function("Number(document.querySelector('.world').dataset.signalVisibility) > .98")
    assert page.locator('#model-inspector').is_hidden()
    for label,mode,index in [('GitHub','github',1),('LinkedIn','linkedin',2),('Resume','resume',3)]:
        link=page.locator('#contact .contact-links a').filter(has_text=label)
        link.focus()
        page.wait_for_function("([mode,i]) => {const d=document.querySelector('.world').dataset;return d.signalTarget===mode && Number(d.signalWeights.split(',')[i])>.98}",arg=[mode,index],timeout=90000)
        capture(page, path=str(ART / ('closing-'+mode+'.png')))
    page.locator('#contact .contact-links a').last.evaluate('el => el.blur()')
    page.mouse.move(20,20)
    page.wait_for_function("Number(document.querySelector('.world').dataset.signalWeights.split(',')[0])>.98",timeout=90000)
    # Actual pointer hover must work independently of keyboard focus.
    page.locator('#contact .contact-links a').filter(has_text='GitHub').hover()
    page.wait_for_function("Number(document.querySelector('.world').dataset.signalWeights.split(',')[1])>.98",timeout=90000)
    page.mouse.move(20,20)
    page.wait_for_function("Number(document.querySelector('.world').dataset.signalWeights.split(',')[0])>.98",timeout=90000)
    # Independently inspect the inner hub and confirm it settles before proceeding.
    go_chapter(page, 0)
    page.mouse.move(20, 20)
    page.locator('#model-inspector summary').click()
    page.get_by_role('button', name='Optical track', exact=True).click()
    page.wait_for_function("JSON.parse(document.querySelector('.world').dataset.partStrengths || '{}').optics > .92", timeout=90000)
    capture(page, path=str(ART / 'interactive-optical-track.png'))
    page.get_by_role('button', name='Suspension frame', exact=True).click()
    page.wait_for_function("JSON.parse(document.querySelector('.world').dataset.partStrengths || '{}').cradle > .92", timeout=90000)
    capture(page, path=str(ART / 'interactive-suspension-frame.png'))
    page.get_by_role('button', name='Core hub', exact=True).click()
    page.wait_for_function("JSON.parse(document.querySelector('.world').dataset.partStrengths || '{}').hub > .92", timeout=90000)
    capture(page, path=str(ART / 'interactive-hub.png'))
    page.keyboard.press('Escape')
    # Actual pointer raycast and accessible inspection; no synthetic selection event.
    go_chapter(page, 2)
    page.wait_for_function("JSON.parse(document.querySelector('.world').dataset.partPoints || '{}')['worker-1']")
    point = page.locator(".world").evaluate("el => JSON.parse(el.dataset.partPoints)['worker-1']")
    page.mouse.move(*point)
    page.wait_for_function("document.querySelector('.world').dataset.activePart === 'worker-1'", timeout=90000)
    assert page.locator('.model-hint').is_visible()
    assert 'Worker 1' in page.locator('.model-hint').inner_text()
    page.wait_for_function("JSON.parse(document.querySelector('.world').dataset.partStrengths || '{}')['worker-1'] > .92", timeout=90000)
    capture(page, path=str(ART / "interactive-worker.png"))
    page.mouse.move(20, 20)
    page.locator("#model-inspector summary").click()
    queue_button = page.get_by_role("button", name="Durable queue")
    queue_button.focus()
    queue_button.press("Enter")
    page.wait_for_function("document.querySelector('.world').dataset.activePart === 'queue'")
    assert "PostgreSQL" in page.locator("#inspect-description").inner_text()
    page.wait_for_function("JSON.parse(document.querySelector('.world').dataset.partStrengths || '{}').queue > .92", timeout=90000)
    capture(page, path=str(ART / "interactive-queue.png"))
    page.keyboard.press("Escape")
    go_chapter(page, 3)
    page.locator("#model-inspector summary").click()
    page.get_by_role("button", name="Display stand", exact=True).click()
    page.wait_for_function("JSON.parse(document.querySelector('.world').dataset.partStrengths || '{}').stand > .92", timeout=90000)
    capture(page, path=str(ART / "interactive-display-stand.png"))
    page.get_by_role("button", name="Screen", exact=True).click()
    page.wait_for_function("document.querySelector('.world').dataset.screenView === 'login'", timeout=90000)
    page.get_by_role("button", name="Screen", exact=True).click()
    page.wait_for_function("document.querySelector('.world').dataset.screenView === 'register'", timeout=90000)
    page.keyboard.press("Escape")
    # Capture the actual handoff, including reverse scroll, not just endpoints.
    for progress in (0.38, 0.71, 1.71, 2.48, 2.70, 2.77, 2.87, 3.75, 4.73):
        form = go_fraction(page, progress)
        mask = float(page.locator("body").evaluate("el => el.style.getPropertyValue('--right-mask')"))
        assert 0 <= mask <= 1
        if progress == 2.48:
            assert float(page.locator('#nexus .copy').evaluate('el => getComputedStyle(el).opacity')) > .98
            assert abs(form[1]-1) < .03
        if progress == 2.77:
            assert float(page.locator('#nexus .copy').evaluate('el => getComputedStyle(el).opacity')) < .15
            assert 0 < mask < 1
        assert not (form[1] > .005 and form[2] > .005), (progress, form)
        capture(page, path=str(ART / f"transition-{progress:.2f}.png"))
    before = go_fraction(page, 2.77)
    go_fraction(page, 2.87)
    after = go_fraction(page, 2.77)
    assert all(abs(a-b)<.13 for a,b in zip(before, after)), (before, after)
    go_chapter(page, 0)
    assert int(page.locator(".world").get_attribute("data-draw-calls")) > 0
    assert int(page.locator(".world").get_attribute("data-triangles")) > 0
    # The renderer now reports every pass, including a newly invalidated
    # shadow map. Measure a steady camera-only frame separately.
    page.wait_for_function("""() => {
        const d=document.querySelector('.world').dataset;
        return Number(d.position)<.001&&Number(d.pixelRatio)===Number(d.nativePixelRatio);
    }""",timeout=90000)
    page.mouse.move(90,90)
    page.wait_for_function("""()=>Number(document.querySelector('.world').dataset.rigidBatchesSaved)>0""",timeout=90000)
    print("Complete pipeline diagnostics:",page.locator(".world").evaluate("el=>({...el.dataset})"),flush=True)
    page.wait_for_function("""()=>Number(document.querySelector('.world').dataset.drawCalls)<160""",timeout=90000)
    assert float(page.locator(".world").get_attribute("data-pixel-ratio")) > 0
    page.wait_for_function("""() => {
        const d = document.querySelector('.world').dataset;
        return Math.abs(Number(d.position)) < .001 && Number(d.pixelRatio) === Number(d.nativePixelRatio);
    }""", timeout=90000)
    capture(page, path=str(ART / 'desktop-refined-hero.png'))
    print("Active rendering diagnostics (software-rendered CI, not physical-device FPS):", page.locator(".world").evaluate("el => Object.fromEntries(Object.entries(el.dataset))"), flush=True)
    audit(page)
    page.get_by_role("button", name="Pause motion").click()
    assert page.locator("#world-canvas").is_hidden()
    assert page.locator(".world-fallback").is_visible()
    assert page.get_by_role("button", name="Enable motion").get_attribute("aria-pressed") == "true"
    page.get_by_role("button", name="Enable motion").click()
    assert page.locator("#world-canvas").is_visible()
    go_chapter(page, 0)

    for width, height in ((1920,1080),(1366,768),(1024,768),(768,1024),(390,844),(375,812),(320,568)):
        width_ok(page, width, height)
    width_ok(page, 390, 844)
    menu=page.locator('.mobile-menu')
    menu.locator('summary').click()
    assert menu.get_by_role('link',name='About').is_visible()
    assert menu.get_by_role('link',name='Contact').is_visible()
    page.keyboard.press('Escape')
    assert not menu.evaluate('el => el.open')
    menu.locator('summary').click()
    menu.get_by_role('link',name='Contact').click()
    assert not menu.evaluate('el => el.open')
    go_chapter(page,5)
    width_ok(page,320,568)
    menu.locator('summary').click()
    assert menu.get_by_role('link',name='Resume').is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.keyboard.press('Escape')
    width_ok(page,390,844)
    for index, name in enumerate(CHAPTERS):
        go_chapter(page, index)
        capture(page, path=str(ART / f"mobile-{index + 1:02}-{name}.png"), animations="disabled")
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("#world-canvas", state="hidden", timeout=90000)
    assert page.locator("body").evaluate("el => el.classList.contains('static')")
    page.goto(URL+"overview.html")
    assert page.get_by_role("heading", name="Selected work").is_visible()
    assert page.get_by_role("link", name="Resume").first.is_visible()
    assert page.locator("canvas").count() == 0
    assert page.locator("a[href*='leetcode.com']").count() == 0
    audit(page)

    page.goto(URL+"projects/nexus.html")
    page.get_by_role("button", name="Run six jobs").click()
    assert page.locator("#done-count").inner_text() == "6"
    page.locator("#reset-jobs").click()
    assert page.locator("#done-count").inner_text() == "0"
    assert page.get_by_text("428.24", exact=True).is_visible()
    for label in ("Claim job", "Simulate crash", "Expire lease", "Reclaim job", "Attempt stale commit"):
        page.get_by_role("button", name=label).click()
    assert page.locator("#recovery-job").inner_text() == "Succeeded"
    assert page.locator("#recovery-a").inner_text() == "Commit rejected"
    assert page.get_by_role("button", name="Result persisted").is_disabled()
    page.locator("#recovery-reset").click()
    assert page.locator("#recovery-job").inner_text() == "Queued"
    capture(page, path=str(ART / "mobile-nexus-case.png"), full_page=True)
    audit(page)
    page.emulate_media(reduced_motion="no-preference")
    page.get_by_role("button", name="Run six jobs").click()
    page.wait_for_function("document.querySelector('#done-count').textContent === '6'", timeout=90000)
    page.goto(URL+"projects/fintrack.html")
    page.wait_for_function("document.querySelector('.product-figure img').naturalWidth > 0")
    page.locator(".auth-figures").scroll_into_view_if_needed()
    page.wait_for_function("Array.from(document.querySelectorAll('.auth-figures img')).every(img => img.naturalWidth > 0)")
    audit(page)
    width_ok(page, 1440, 900)
    capture(page, path=str(ART / "desktop-fintrack-case.png"), full_page=True)
    page.goto(URL+"projects/nexus.html")
    capture(page, path=str(ART / "desktop-nexus-case.png"), full_page=True)

    response = page.request.get(URL+"resume.pdf")
    assert response.ok and response.headers["content-type"].startswith("application/pdf")
    assert response.body().startswith(b"%PDF-")
    page.goto(URL+"resume.html")
    assert page.get_by_role("link", name="Download PDF").get_attribute("download") == "Shreyas_Lohia_Resume.pdf"
    assert not errors, errors

    fallback = browser.new_page(java_script_enabled=False, viewport={"width":390,"height":844})
    fallback.goto(URL)
    assert fallback.locator(".world-fallback").is_visible()
    assert fallback.get_by_role("link", name="View resume").is_visible()
    fallback.get_by_role("link", name="Quick view").click()
    assert fallback.get_by_role("heading", name="Selected work").is_visible()
    fallback.goto(URL+"projects/nexus.html")
    assert fallback.locator("#lab-controls").is_hidden()
    assert fallback.get_by_role("heading", name="Recovering from failure").is_visible()

    no_gpu = browser.new_page()
    no_gpu.add_init_script("""const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
          return type.startsWith('webgl') ? null : getContext.call(this, type, ...args);
        };""")
    no_gpu.goto(URL, wait_until="networkidle")
    no_gpu.wait_for_selector('.world[data-renderer="fallback"]')
    assert no_gpu.locator('.world[data-renderer="fallback"]').count() == 1
    assert no_gpu.locator("#world-canvas").is_hidden()
    assert no_gpu.get_by_role("link", name="View resume").is_visible()
    mobile_start = browser.new_page(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True)
    # Preserve the startup artwork and verify automatic mobile WebGL initialization.
    pre_js = browser.new_page(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True)
    pre_js.route("**/journey.mjs", lambda route: route.abort())
    pre_js.goto(URL, wait_until="networkidle")
    pre_js.evaluate("document.fonts.ready")
    assert pre_js.locator(".world-fallback").is_visible()
    assert 'rendered-startup.svg' in pre_js.locator('.world-fallback').evaluate('el => getComputedStyle(el).backgroundImage')
    assert pre_js.locator('body').evaluate("el=>el.classList.contains('immersive') && el.classList.contains('standby')")
    mobile_start_positions=pre_js.evaluate("()=>[...document.querySelectorAll('main > section[data-chapter]')].map(el=>({y:el.offsetTop,h:el.offsetHeight}))")
    capture(pre_js, path=str(ART / "mobile-startup.png"))
    pre_js.close()
    mobile_start.goto(URL, wait_until="domcontentloaded")
    mobile_start.wait_for_selector("#world-canvas", state="visible", timeout=90000)
    mobile_start.wait_for_selector(".world-fallback", state="hidden", timeout=90000)
    assert mobile_start.get_by_role("button", name="Pause motion").is_visible()
    assert mobile_start.get_by_role("heading", level=1).is_visible()
    assert mobile_start.evaluate("document.documentElement.scrollWidth <= innerWidth")
    mobile_start.evaluate("document.fonts.ready")
    actual_positions=mobile_start.evaluate("()=>[...document.querySelectorAll('main > section[data-chapter]')].map(el=>({y:el.offsetTop,h:el.offsetHeight}))")
    assert len(actual_positions)==len(mobile_start_positions)==6
    for before,after in zip(mobile_start_positions,actual_positions):
        assert abs(before["y"]-after["y"])<=2 and abs(before["h"]-after["h"])<=2,(before,after)
    # A stored manual pause and the reduced-motion preference must still be respected.
    paused = browser.new_page()
    paused.add_init_script("sessionStorage.setItem('path-motion','off')")
    paused.goto(URL, wait_until="networkidle")
    assert paused.locator("#world-canvas").is_hidden()
    assert not paused.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('three.module'))")
    paused.close()
    accessible = browser.new_page(reduced_motion="reduce")
    accessible.goto(URL, wait_until="networkidle")
    assert accessible.locator("#world-canvas").is_hidden()
    assert accessible.locator(".world-fallback").is_visible()
    assert 'rendered-startup.svg' not in accessible.locator('.world-fallback').evaluate('el => getComputedStyle(el).backgroundImage')
    accessible.close()
    # Long mobile chapter backgrounds must not obscure the fixed artwork.
    go_chapter(mobile_start, 2)
    assert mobile_start.locator('#nexus').evaluate("el=>getComputedStyle(el).backgroundImage") == "none"
    assert mobile_start.locator('#nexus').evaluate("el=>getComputedStyle(el).backgroundColor") == "rgba(0, 0, 0, 0)"
    assert mobile_start.locator('#world-canvas').is_visible()
    assert mobile_start.locator('.world').bounding_box()["height"] > 250
    assert float(mobile_start.locator('.world').get_attribute("data-form").split(",")[1]) > .97
    capture(mobile_start, path=str(ART / "mobile-nexus-artwork.png"))
    go_chapter(mobile_start, 3)
    mobile_start.locator("#model-inspector summary").tap()
    panel = mobile_start.locator('.inspect-panel').bounding_box()
    assert panel['x'] >= 8 and panel['x'] + panel['width'] <= 382, panel
    mobile_start.get_by_role("button", name="Screen", exact=True).tap()
    mobile_start.wait_for_function("document.querySelector('.world').dataset.screenView === 'login'", timeout=90000)
    capture(mobile_start, path=str(ART / "mobile-interactive-screen.png"))
    browser.close()

    # Independent content and layout checks on other browser engines.
    for engine in (p.firefox, p.webkit):
        other = engine.launch()
        page = other.new_page(viewport={"width":390,"height":844}, reduced_motion="reduce")
        page.goto(URL)
        assert page.get_by_role("link", name="View resume").is_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        page.goto(URL+"overview.html")
        assert page.get_by_role("heading", name="Selected work").is_visible()
        page.goto(URL+"projects/nexus.html")
        assert page.get_by_role("heading", name="Architecture").is_visible()
        other.close()

print("Browser checks passed: six WebGL chapters, one persistent canvas, responsive layout, motion, quick view, case studies, PDF, fallbacks, Firefox and WebKit reading paths.")

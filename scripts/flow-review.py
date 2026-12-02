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
    page.wait_for_selector('.world[data-renderer="webgl"][data-scroll-lag]',timeout=180000)
    samples=[]
    for target in [.18,.40,.58,.72,.86,1.02,1.20,1.46,2.72,3.0,2.8,2.62,2.4,0.0,5.0,0.0]:
        page.evaluate("""p=>{
          const s=[...document.querySelectorAll('main>section[data-chapter]')],i=Math.floor(p),h=document.querySelector('.topbar').offsetHeight;
          const from=s[i].getBoundingClientRect().top+scrollY-h,to=s[Math.min(i+1,5)].getBoundingClientRect().top+scrollY-h;
          scrollTo({top:from+(to-from)*(p-i),behavior:'instant'});
        }""",target)
        print("Checking scroll target",target,flush=True)
        try:
            page.wait_for_function("""p=>{
              const d=document.querySelector('.world').dataset;
              return Math.abs(Number(d.desired)-p)<.003&&Math.abs(Number(d.position)-p)<.038&&Number(d.scrollLag)<=.0351&&d.renderMode==='showcase'&&d.scrollMode==='idle';
            }""",arg=target,timeout=90000)
        except Exception:
            print("Scroll failure",json.dumps(page.evaluate("""()=>({scrollY,reading:document.body.dataset.scrollProgress,world:{...document.querySelector(\'.world\').dataset}})""")),flush=True)
            print("Page errors:",errors,flush=True)
            raise
        sample=page.evaluate("""()=>({
          input:Number(document.body.dataset.scrollProgress),
          rendered:Number(document.querySelector('.world').dataset.position),
          lag:Number(document.querySelector('.world').dataset.scrollLag),
          mask:Number(document.body.style.getPropertyValue('--right-mask'))
        })""")
        samples.append(sample)
    # Native wheel input, including a reversal, must move the document itself.
    page.evaluate("scrollTo({top:240,behavior:'instant'})")
    page.wait_for_function("Math.abs(scrollY-240)<2")
    page.mouse.move(700,440)
    for amount in (240,-160,360,-240):
        before=page.evaluate("scrollY")
        page.mouse.wheel(0,amount)
        page.wait_for_function("a=>Math.sign(a[1])*(scrollY-a[0])>15",arg=[before,amount],timeout=90000)
        page.wait_for_function("""()=>{
            const d=document.querySelector('.world').dataset;
            return Math.abs(Number(d.desired)-Number(d.position))<.038&&Number(d.scrollLag)<=.0351;
        }""",timeout=90000)
        samples.append(page.evaluate("""()=>({input:Number(document.body.dataset.scrollProgress),
            rendered:Number(document.querySelector('.world').dataset.position),
            lag:Number(document.querySelector('.world').dataset.scrollLag),
            mask:Number(document.body.style.getPropertyValue('--right-mask'))})"""))
    # Rapid, continuous wheel input and reversals should never leave the
    # painted camera chasing an old scroll event after the document settles.
    page.evaluate("scrollTo({top:0,behavior:'instant'})")
    page.wait_for_function("Number(document.querySelector('.world').dataset.position)<.003",timeout=90000)
    continuous=[]
    for direction in (1,-1):
        before=page.evaluate("scrollY")
        for _ in range(12):
            page.mouse.wheel(0,direction*100)
        page.wait_for_function("a=>a[1]*(scrollY-a[0])>15",arg=[before,direction],timeout=90000)
        page.wait_for_function("""()=>{
            const d=document.querySelector('.world').dataset;
            return Math.abs(Number(d.position)-Number(document.body.dataset.scrollProgress))<.038
                && Number(d.scrollLag)<=.0351;
        }""",timeout=90000)
        continuous.append(page.evaluate("""()=>({
            scroll:scrollY,desired:Number(document.querySelector('.world').dataset.desired),
            position:Number(document.querySelector('.world').dataset.position),
            frameP50:Number(document.querySelector('.world').dataset.frameP50||0),
            frameP95:Number(document.querySelector('.world').dataset.frameP95||0)
        })"""))
    assert continuous[0]["scroll"]>continuous[1]["scroll"],continuous
    # Continuous movement must retain full quality even during native scroll.
    page.evaluate("""()=>{let n=0;window.scrollProbe=setInterval(()=>{
      window.dispatchEvent(new WheelEvent('wheel',{deltaY:12}));
      scrollBy({top:12,behavior:'instant'});
      if(++n===60)clearInterval(window.scrollProbe);
    },50)}""")
    page.wait_for_function("""()=>{
      const d=document.querySelector('.world').dataset;
      return d.renderMode==='scroll'&&d.effects==='full'
        &&Number(d.pixelRatio)===Number(d.nativePixelRatio)&&d.shadows==='true';
    }""",timeout=90000)
    page.wait_for_function("""()=>{
      const d=document.querySelector('.world').dataset;
      return d.renderMode==='showcase'&&d.scrollMode==='idle'&&d.effects==='full'
        &&Number(d.pixelRatio)===Number(d.nativePixelRatio)&&d.shadows==='true'
        &&Math.abs(Number(d.position)-Number(document.body.dataset.scrollProgress))<.004;
    }""",timeout=90000)
    print("Full-resolution continuous rendering and exact settled pose verified",flush=True)
    # Switching to the compact layout should keep the same fractional chapter.
    page.evaluate("""()=>{const s=[...document.querySelectorAll('main>section[data-chapter]')],h=document.querySelector('.topbar').offsetHeight;
        scrollTo({top:s[2].offsetTop-h+(s[3].offsetTop-s[2].offsetTop)*.42,behavior:'instant'});
    }""")
    page.wait_for_function("Math.floor(Number(document.body.dataset.scrollProgress))===2",timeout=90000)
    prior=page.evaluate("Number(document.body.dataset.scrollProgress)")
    page.get_by_role("button",name="Pause motion").click()
    page.wait_for_function("p=>document.body.classList.contains('static')&&Math.abs(Number(document.body.dataset.scrollProgress)-p)<.015",arg=prior,timeout=90000)
    page.get_by_role("button",name="Enable motion").click()
    page.wait_for_function("p=>document.body.classList.contains('immersive')&&Math.abs(Number(document.body.dataset.scrollProgress)-p)<.015",arg=prior,timeout=90000)
    assert not errors,errors
    assert page.evaluate("getComputedStyle(document.documentElement).scrollBehavior")== "auto"
    assert page.evaluate("document.querySelectorAll('canvas#world-canvas').length") == 1
    (ART/"flow-review.json").write_text(json.dumps({"samples":samples,"maximumReportedLag":max(s["lag"] for s in samples),"continuousWheel":continuous},indent=2))
    print("Native scroll: forward, reverse, fast jumps and scene/mask synchronization verified",flush=True)
    browser.close()

import { chapterProgress, scrollAtProgress, copyAt, holds, rightMaskAt, interludeAt } from './timeline.mjs';
import { chromaAt, applyChroma } from './chroma.mjs';

const sections = [...document.querySelectorAll('main > section[data-chapter]')];
const nav = [...document.querySelectorAll('nav a[href^="#"]')];
const bar = document.querySelector('.progress');
const header = document.querySelector('.topbar');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const toggle = document.querySelector('#motion-toggle');
const mobileMenu = document.querySelector('.mobile-menu');
if (mobileMenu) {
  const summary=mobileMenu.querySelector('summary');
  mobileMenu.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{mobileMenu.open=false;}));
  document.addEventListener('pointerdown',event=>{if(mobileMenu.open&&!mobileMenu.contains(event.target))mobileMenu.open=false;},{passive:true});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&mobileMenu.open){mobileMenu.open=false;summary.focus();}});
  matchMedia('(min-width:761px)').addEventListener('change',event=>{if(event.matches)mobileMenu.open=false;});
}
let starts = [], frame = 0, current = -1, scrollExtent = 1, lastReading = NaN;
let lastHeader=0,measureFrame=0;
const setStyle=(el,name,value)=>{const next=String(value);if(el.style.getPropertyValue(name)!==next)el.style.setProperty(name,next);};
let paused = false;
try { paused = sessionStorage.getItem('path-motion') === 'off'; } catch {}
// Start automatically on desktop and mobile; respect explicit motion preferences.
let enabled = !reduced.matches && !navigator.connection?.saveData && !paused;
let requested = enabled;
let rendererState = "idle";
let pending = null;

function loadWorld() {
  if (rendererState !== "idle" || pending) return;
  // Begin the download immediately. The poster stays visible until WebGL paints.
  pending = import("./world.mjs")
    .catch(() => document.dispatchEvent(new Event("path:fallback")));
}

function measure() {
  measureFrame=0;
  const y=scrollY,headerHeight=header.offsetHeight;
  if(headerHeight!==lastHeader){lastHeader=headerHeight;setStyle(document.documentElement,'--journey-header',headerHeight+'px');}
  starts=sections.map(section=>section.getBoundingClientRect().top+y-headerHeight);
  scrollExtent=Math.max(1,document.documentElement.scrollHeight-innerHeight);
  if(frame)cancelAnimationFrame(frame);
  refresh();
}
// Read the latest native input directly, even when the WebGL callback runs
// before the reading layer's scheduled callback in the same animation frame.
export function sampleScrollProgress(y=scrollY){
  const progress=chapterProgress(y,starts),rounded=Math.round(progress);
  return Math.abs(progress-rounded)<.002?rounded:progress;
}
function scheduleMeasure(){if(!measureFrame)measureFrame=requestAnimationFrame(measure);}
function refresh() {
  frame=0;
  const y=scrollY,progress=chapterProgress(y,starts);
  const readingProgress=sampleScrollProgress(y);
  if(rendererState!=='ready'||!enabled)applyChroma(document.body,chromaAt(progress));
  const active = Math.min(sections.length - 1, Math.floor(readingProgress));
  const barTransform='scaleX('+Math.min(1,Math.max(0,y/scrollExtent))+')';
  if(bar.style.transform!==barTransform)bar.style.transform=barTransform;
  if (active !== current) {
    current = active;
    for (const link of nav) {
      const id = link.getAttribute('href');
      const selected = id === '#work' ? active >= 1 && active <= 3 : id === '#' + sections[active].id;
      if (selected) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    document.body.dataset.chapter = String(active);
  }
  // The text stays fully readable during its hold. As the next shot forms,
  // the departing chapter's backdrop gently opens rather than abruptly cutting.
  const index = Math.floor(progress);
  const u = Math.max(0, Math.min(1, (progress-index-holds[index])/Math.max(.01,.96-holds[index])));
  const exit = u*u*(3-2*u);
  // One viewport-wide light mask, blended between text sides. Section
  // backgrounds previously produced horizontal seams at chapter boundaries.
  if(rendererState!=='ready'||!enabled)setStyle(document.body,'--right-mask',rightMaskAt(progress));
  setStyle(document.body,'--scroll-glimpse',interludeAt(progress));
  const reported=progress.toFixed(4);
  if(document.body.dataset.scrollProgress!==reported)document.body.dataset.scrollProgress=reported;
  for (let i=0;i<sections.length;i++) {
    setStyle(sections[i],'--departure',i===index&&i<sections.length-1?exit:0);
    const visibility=copyAt(readingProgress,i);
    setStyle(sections[i],'--copy-visibility',visibility);
    sections[i].classList.toggle('between-beats',visibility<.12);
  }
  if(readingProgress!==lastReading){lastReading=readingProgress;document.dispatchEvent(new CustomEvent('path:scroll',{detail:readingProgress}));}
}
function applyMotion() {
  const oldY=scrollY,oldProgress=starts.length?chapterProgress(oldY,starts):null;
  const wasStatic = document.body.classList.contains('static');
  document.body.classList.toggle('static', !enabled);
  document.body.classList.toggle('immersive', enabled);
  // Keep the introductory art and readable copy during asynchronous setup.
  document.body.classList.toggle('standby', enabled && rendererState !== 'ready');
  if (wasStatic === enabled && oldProgress !== null) {
    const y=scrollY,height=header.offsetHeight;
    const newStarts=sections.map(section=>section.getBoundingClientRect().top+y-height);
    scrollTo({top:oldY<2?0:Math.max(0,scrollAtProgress(oldProgress,newStarts)),behavior:'instant'});
  }
  const loading = enabled && requested && rendererState !== 'ready' && rendererState !== 'failed';
  toggle.textContent = loading ? 'Loading 3D…' : !requested ? 'Start 3D' : enabled ? 'Pause motion' : 'Enable motion';
  toggle.setAttribute('aria-busy', String(loading));
  toggle.setAttribute('aria-pressed', String(!enabled));
  toggle.hidden = rendererState === 'failed';
  lastReading=NaN;
  document.dispatchEvent(new CustomEvent('path:motion', {detail: enabled}));
  if (enabled && requested) loadWorld();
  scheduleMeasure();
}
document.addEventListener('path:ready', () => {
  rendererState = "ready";
  applyMotion();
});
document.addEventListener('path:fallback', () => {
  rendererState = "failed";
  enabled = false;
  applyMotion();
});
toggle.addEventListener('click', () => {
  if (rendererState === "failed") return;
  enabled = !requested || !enabled;
  requested = true;
  paused = !enabled;
  try { sessionStorage.setItem('path-motion', enabled ? 'on' : 'off'); } catch {}
  applyMotion();
});
reduced.addEventListener('change', event => {
  enabled = !event.matches && !paused && rendererState !== "failed" && (requested || !navigator.connection?.saveData);
  if (enabled) requested = true;
  applyMotion();
});
addEventListener('scroll', () => {
  if (!frame) frame = requestAnimationFrame(refresh);
}, {passive: true});
// Direct section navigation is deliberate, not a wheel gesture. Let the
// browser move the document natively; align the camera to the chosen shot
// rather than touring several unrelated chapters after clicking a link.
function alignAnchor(){
  requestAnimationFrame(()=>{
    measure();
    document.dispatchEvent(new CustomEvent('path:navigate',{detail:sampleScrollProgress()}));
  });
}
document.addEventListener('click',event=>{
  const link=event.target.closest?.('a[href^="#"]');
  if(!link||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  alignAnchor();
});
addEventListener('hashchange',alignAnchor);
addEventListener('resize',scheduleMeasure);
if ('ResizeObserver' in window){
  const observer=new ResizeObserver(scheduleMeasure);
  observer.observe(document.querySelector('main'));observer.observe(header);
}
document.fonts?.ready.then(scheduleMeasure);
applyMotion();
measure();
if(location.hash)alignAnchor();

import { chapterProgress, scrollAtProgress, copyAt, holds, rightMaskAt, interludeAt } from './timeline.mjs';
import { chromaAt } from './chroma.mjs';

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
let starts = [], frame = 0, current = -1;
let enabled = !reduced.matches && !navigator.connection?.saveData && !matchMedia('(max-width: 760px)').matches;
let requested = false;
try { if (sessionStorage.getItem('path-motion') === 'off') enabled = false; } catch {}
let rendererState = "idle";
let pending = null;

function loadWorld() {
  if (rendererState !== "idle" || pending) return;
  // Let the main content paint before downloading and initializing the renderer.
  pending = new Promise(resolve => {
    const start = () => resolve(enabled ? import("./world.mjs") : null);
    if ("requestIdleCallback" in window) requestIdleCallback(start, {timeout: 1000});
    else requestAnimationFrame(() => setTimeout(start, 0));
  }).then(result => { if (!result) { pending = null; if (enabled) loadWorld(); } })
    .catch(() => document.dispatchEvent(new Event("path:fallback")));
}

function measure() {
  starts = sections.map(section => section.getBoundingClientRect().top + scrollY - header.offsetHeight);
  refresh();
}
function refresh() {
  frame = 0;
  const progress = chapterProgress(scrollY, starts);
  // Snap only sub-pixel chapter-boundary error from native anchor rounding.
  const rounded=Math.round(progress);
  const readingProgress=Math.abs(progress-rounded)<.002?rounded:progress;
  if(rendererState!=='ready'||!enabled)document.body.style.setProperty('--journey-accent',chromaAt(progress).accent);
  const active = Math.min(sections.length - 1, Math.floor(progress + .08));
  bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))) + ')';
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
  const u = Math.max(0, Math.min(1, (progress-index-holds[index])/.38));
  const exit = u*u*(3-2*u);
  // One viewport-wide light mask, blended between text sides. Section
  // backgrounds previously produced horizontal seams at chapter boundaries.
  if(rendererState!=='ready'||!enabled)document.body.style.setProperty('--right-mask',String(rightMaskAt(progress)));
  document.body.style.setProperty('--scroll-glimpse',String(interludeAt(progress)));
  document.body.dataset.scrollProgress=progress.toFixed(4);
  for (let i=0;i<sections.length;i++) {
    sections[i].style.setProperty('--departure', i===index && i<sections.length-1 ? String(exit) : '0');
    const visibility=copyAt(readingProgress,i);
    sections[i].style.setProperty('--copy-visibility',String(visibility));
    sections[i].classList.toggle('between-beats',visibility<.12);
  }
  document.dispatchEvent(new CustomEvent('path:scroll', {detail: readingProgress}));
}
function applyMotion() {
  const oldProgress=starts.length?chapterProgress(scrollY,starts):null;
  const wasStatic = document.body.classList.contains('static');
  document.body.classList.toggle('static', !enabled);
  document.body.classList.toggle('immersive', enabled);
  // Keep the introductory art and readable copy during asynchronous setup.
  document.body.classList.toggle('standby', enabled && rendererState !== 'ready');
  if (wasStatic === enabled && oldProgress !== null) {
    const newStarts=sections.map(section=>section.getBoundingClientRect().top+scrollY-header.offsetHeight);
    scrollTo({top:Math.max(0,scrollAtProgress(oldProgress,newStarts)),behavior:'instant'});
  }
  const loading = enabled && requested && rendererState !== 'ready' && rendererState !== 'failed';
  toggle.textContent = loading ? 'Loading 3D…' : !requested ? 'Start 3D' : enabled ? 'Pause motion' : 'Enable motion';
  toggle.setAttribute('aria-busy', String(loading));
  toggle.setAttribute('aria-pressed', String(!enabled));
  toggle.hidden = rendererState === 'failed';
  document.dispatchEvent(new CustomEvent('path:motion', {detail: enabled}));
  if (enabled && requested) loadWorld();
  requestAnimationFrame(measure);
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
  try { sessionStorage.setItem('path-motion', enabled ? 'on' : 'off'); } catch {}
  applyMotion();
});
reduced.addEventListener('change', event => { enabled = !event.matches && rendererState !== "failed" && (requested || !matchMedia('(max-width: 760px)').matches); applyMotion(); });
addEventListener('scroll', () => {
  if (enabled && !requested && scrollY > 40) {
    requested = true;
    applyMotion();
  }
  if (!frame) frame = requestAnimationFrame(refresh);
}, {passive: true});
addEventListener('resize', measure);
if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.querySelector('main'));
document.fonts?.ready.then(measure);
applyMotion();
measure();

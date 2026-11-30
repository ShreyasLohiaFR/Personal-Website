import { chapterProgress } from './timeline.mjs';

const sections = [...document.querySelectorAll('[data-chapter]')];
const rails = [...document.querySelectorAll('[data-rail]')];
const nav = [...document.querySelectorAll('nav a[href^="#"]')];
const bar = document.querySelector('.progress');
const header = document.querySelector('.topbar');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const toggle = document.querySelector('#motion-toggle');
let starts = [], frame = 0, current = -1;
let enabled = !reduced.matches && !navigator.connection?.saveData;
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
  const active = Math.min(sections.length - 1, Math.floor(progress + .2));
  bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))) + ')';
  if (active !== current) {
    current = active;
    for (const rail of rails) {
      if (Number(rail.dataset.rail) === active) rail.setAttribute('aria-current', 'location');
      else rail.removeAttribute('aria-current');
    }
    for (const link of nav) {
      const id = link.getAttribute('href');
      const selected = id === '#work' ? active >= 1 && active <= 3 : id === '#' + sections[active].id;
      if (selected) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    document.body.dataset.chapter = String(active);
  }
  document.dispatchEvent(new CustomEvent('path:scroll', {detail: progress}));
}
function applyMotion() {
  const anchor = sections[current];
  const anchorOffset = anchor?.getBoundingClientRect().top;
  const wasStatic = document.body.classList.contains('static');
  document.body.classList.toggle('static', !enabled);
  if (wasStatic === enabled && anchor && anchorOffset !== undefined) {
    scrollTo({top: scrollY + anchor.getBoundingClientRect().top - anchorOffset, behavior:'instant'});
  }
  toggle.textContent = enabled ? 'Pause motion' : 'Enable motion';
  toggle.setAttribute('aria-pressed', String(!enabled));
  toggle.hidden = rendererState === 'failed';
  document.dispatchEvent(new CustomEvent('path:motion', {detail: enabled}));
  if (enabled) loadWorld();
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
  enabled = !enabled;
  try { sessionStorage.setItem('path-motion', enabled ? 'on' : 'off'); } catch {}
  applyMotion();
});
reduced.addEventListener('change', event => { enabled = !event.matches && rendererState !== "failed"; applyMotion(); });
addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(refresh); }, {passive: true});
addEventListener('resize', measure);
if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.querySelector('main'));
document.fonts?.ready.then(measure);
applyMotion();
measure();

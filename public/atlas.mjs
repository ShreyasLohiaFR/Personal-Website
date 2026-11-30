import { createQueue, startQueue, advanceQueue, JOB_COUNT } from './simulation.mjs';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const progress = document.querySelector('.progress');
let scrollFrame = 0;
function updateProgress() {
  scrollFrame = 0;
  const distance = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0, scrollY / Math.max(distance, 1))) + ')';
}
addEventListener('scroll', () => {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateProgress);
}, { passive: true });
addEventListener('resize', updateProgress);
updateProgress();

const controls = document.querySelector('#lab-controls');
const run = document.querySelector('#run-jobs');
const reset = document.querySelector('#reset-jobs');
const status = document.querySelector('#model-status');
const queued = document.querySelector('#queue-count');
const done = document.querySelector('#done-count');
const workers = ['a', 'b'].map(id => ({
  label: document.querySelector('#worker-' + id),
  bar: document.querySelector('#worker-' + id + '-progress')
}));

function makeTiles(id) {
  const root = document.getElementById(id);
  return Array.from({length: JOB_COUNT}, () => root.appendChild(document.createElement('i')));
}
const queueTiles = makeTiles('queue-tiles');
const doneTiles = makeTiles('done-tiles');
let state = createQueue();
let frame = 0;
let previous = 0;
let running = false;

function paint() {
  queued.textContent = state.waiting.length;
  done.textContent = state.done;
  queueTiles.forEach((tile, i) => tile.classList.toggle('active', i < state.waiting.length));
  doneTiles.forEach((tile, i) => tile.classList.toggle('active', i < state.done));
  state.active.forEach((job, i) => {
    workers[i].label.textContent = job ? 'Job ' + String(job.id + 1).padStart(2, '0') : 'Idle';
    workers[i].bar.style.width = job ? (100 * (1 - job.left / job.ms)) + '%' : '0%';
  });
  const message = running
    ? state.waiting.length + ' queued · ' + state.active.filter(Boolean).length + ' running · ' + state.done + ' completed'
    : state.done === JOB_COUNT ? '6 of 6 jobs completed in the illustrative model.' : 'Ready. One queue, two simulated workers.';
  if (status.textContent !== message) status.textContent = message;
  run.disabled = running;
}
function tick(now) {
  const elapsed = previous ? now - previous : 0;
  previous = now;
  state = advanceQueue(state, elapsed);
  running = state.done < JOB_COUNT;
  paint();
  frame = running ? requestAnimationFrame(tick) : 0;
}
function stop() {
  cancelAnimationFrame(frame);
  frame = previous = 0;
  running = false;
}
run.addEventListener('click', () => {
  stop();
  state = advanceQueue(startQueue(), motion.matches ? 10000 : 0);
  running = state.done < JOB_COUNT;
  paint();
  if (running) frame = requestAnimationFrame(tick);
});
reset.addEventListener('click', () => { stop(); state = createQueue(); paint(); });
motion.addEventListener('change', event => {
  if (event.matches && running) { stop(); state = advanceQueue(state, 10000); paint(); }
});
controls.hidden = false;
paint();

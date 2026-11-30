// A deterministic illustration of a shared queue, not a benchmark.
export const JOB_COUNT = 6;
export const WORKER_COUNT = 2;
const duration = [720, 1040, 890, 1200, 830, 960];

export function createQueue() {
  return { waiting: [], active: Array(WORKER_COUNT).fill(null), done: 0 };
}

export function startQueue() {
  return { ...createQueue(), waiting: duration.map((ms, id) => ({ id, ms })) };
}

// Advance elapsed time in order, including multiple completions in a long frame.
export function advanceQueue(state, elapsed) {
  let remaining = Math.max(0, elapsed);
  const waiting = state.waiting.slice();
  const active = state.active.map(job => job && { ...job });
  let done = state.done;
  while (true) {
    for (let i = 0; i < active.length; i++) {
      if (!active[i] && waiting.length) {
        const job = waiting.shift();
        active[i] = { ...job, left: job.ms };
      }
    }
    const running = active.filter(Boolean);
    if (!running.length || remaining === 0) break;
    const step = Math.min(remaining, ...running.map(job => job.left));
    remaining -= step;
    for (let i = 0; i < active.length; i++) {
      if (!active[i]) continue;
      active[i].left -= step;
      if (active[i].left <= 0) {
        active[i] = null;
        done++;
      }
    }
  }
  return { waiting, active, done };
}

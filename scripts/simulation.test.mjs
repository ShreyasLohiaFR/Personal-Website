import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQueue, startQueue, advanceQueue, JOB_COUNT } from '../public/simulation.mjs';

test('two workers claim jobs from one shared queue', () => {
  const state = advanceQueue(startQueue(), 0);
  assert.deepEqual(state.active.map(job => job.id), [0, 1]);
  assert.equal(state.waiting.length, 4);
  assert.equal(state.done, 0);
});

test('completion immediately releases a worker for the next job', () => {
  const state = advanceQueue(startQueue(), 720);
  assert.equal(state.done, 1);
  assert.equal(state.active[0].id, 2);
  assert.equal(state.active[1].left, 320);
  assert.equal(state.waiting.length, 3);
});

test('large time steps conserve all six jobs and do not mutate input', () => {
  const initial = startQueue();
  const state = advanceQueue(initial, 10000);
  assert.equal(state.done, JOB_COUNT);
  assert.equal(state.waiting.length, 0);
  assert.ok(state.active.every(job => job === null));
  assert.equal(initial.waiting.length, JOB_COUNT);
  assert.equal(initial.done, 0);
});

test('reset state is empty', () => {
  assert.deepEqual(createQueue(), { waiting: [], active: [null, null], done: 0 });
});

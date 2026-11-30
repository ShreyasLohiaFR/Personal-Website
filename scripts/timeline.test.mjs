import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameraAt, chapterProgress, poses } from '../public/timeline.mjs';

test('progress is clamped at both ends and interpolates uneven chapter heights', () => {
  const starts = [0, 700, 1700, 2400, 3300, 4200];
  assert.equal(chapterProgress(-100, starts), 0);
  assert.equal(chapterProgress(700, starts), 1);
  assert.equal(chapterProgress(1200, starts), 1.5);
  assert.equal(chapterProgress(9000, starts), 5);
});
test('each chapter arrives at its intended camera and target', () => {
  for (let index = 0; index < poses.length; index++) {
    assert.deepEqual(cameraAt(index), poses[index]);
  }
});
test('the camera moves forward through one world and reverses deterministically', () => {
  for (let index = .05; index < 5; index += .05) {
    assert.ok(cameraAt(index).camera[2] <= cameraAt(index - .05).camera[2] + .0001);
  }
  assert.deepEqual(cameraAt(2.42), cameraAt(2.42));
});
test('portrait framing produces finite, valid camera coordinates', () => {
  for (let index = 0; index <= 5; index += .05) {
    const pose = cameraAt(index, true);
    assert.ok([...pose.camera, ...pose.target].every(Number.isFinite));
  }
});

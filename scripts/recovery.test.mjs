import {test} from 'node:test';
import assert from 'node:assert/strict';
import {steps,nextStep} from '../public/recovery.mjs';

test('recovery trace invalidates the old lease before a new claim',()=>{
  assert.equal(steps[1].token,'A / 01');
  assert.equal(steps[2].job,'Running');
  assert.equal(steps[3].token,'Invalidated');
  assert.equal(steps[4].token,'B / 02');
  assert.equal(steps[5].a,'Commit rejected');
  assert.equal(steps[5].job,'Succeeded');
});
test('step navigation cannot advance beyond the terminal state',()=>{
  assert.equal(nextStep(0),1);
  assert.equal(nextStep(4),5);
  assert.equal(nextStep(5),5);
});

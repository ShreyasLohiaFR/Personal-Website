import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const files = readdirSync('artifacts').filter(name => /^lighthouse-.*\.json$/.test(name));
assert.equal(files.length, 3);
for (const file of files.sort()) {
  const report = JSON.parse(readFileSync('artifacts/' + file, 'utf8'));
  assert.ok(!report.runtimeError, report.runtimeError?.message);
  const score = Object.fromEntries(Object.entries(report.categories).map(([key, category]) => [key, Math.round(category.score * 100)]));
  const metrics = Object.fromEntries(['largest-contentful-paint','total-blocking-time','cumulative-layout-shift','speed-index'].map(id => [id, report.audits[id]?.displayValue]));
  console.log(JSON.stringify({ file, score, metrics }));
  // Report observed baseline; do not treat a single synthetic run as field data.
  for (const key of ['performance','accessibility','best-practices','seo']) assert.ok(Number.isFinite(report.categories[key]?.score));
}

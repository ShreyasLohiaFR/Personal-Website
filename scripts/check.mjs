import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { resolve, dirname, relative, sep } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve('public');
function pages(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = resolve(dir, entry.name);
    return entry.isDirectory() ? pages(path) : entry.name.endsWith('.html') ? [path] : [];
  });
}
const ids = html => new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));

for (const file of pages(root)) {
  const html = readFileSync(file, 'utf8');
  const name = relative(root, file);
  assert.match(html, /<html lang="en">/, name);
  assert.match(html, /name="viewport"/, name);
  assert.ok(!html.includes('javascript:'), name);
  assert.ok(!/résumé/i.test(html), name + ': use plain Resume labels');
  const anchors = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(anchors).size, anchors.length, name + ': duplicate IDs');
  for (const [, link] of html.matchAll(/\b(?:href|src|data)="([^"]+)"/g)) {
    if (/^https:\/\//.test(link) || link.startsWith('mailto:')) continue;
    const [path, anchor] = link.split('#');
    const target = path ? resolve(dirname(file), path) : file;
    assert.ok(target === root || target.startsWith(root + sep), name + ': path escapes public');
    assert.ok(existsSync(target), name + ': missing ' + link);
    if (anchor) {
      const page = statSync(target).isDirectory() ? resolve(target, 'index.html') : target;
      assert.ok(ids(readFileSync(page, 'utf8')).has(anchor), name + ': missing anchor ' + link);
    }
  }
  for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
    const href = tag.match(/\bhref="([^"]+)"/)?.[1];
    if (!href) continue;
    if (/^https:\/\//i.test(href) && new URL(href).hostname !== 'shreyas-lohia-portfolio.onrender.com') {
      assert.match(tag, /\btarget="_blank"/, name + ': external link must open in new tab');
      assert.match(tag, /\brel="noopener noreferrer"/, name + ': missing external link isolation');
    } else {
      assert.doesNotMatch(tag, /\btarget="_blank"/, name + ': internal link should stay in same tab');
    }
  }
}
for (const asset of ['fonts/space-grotesk.woff2', 'fonts/inter.woff2', 'images/fintrack-landing.png', 'resume.pdf']) {
  assert.ok(statSync(resolve(root, asset)).size > 1000, 'Invalid asset: ' + asset);
}
console.log('Portfolio checks passed: all pages, relative links, assets, anchors and external link isolation.');

'use strict';
// Run after node tools/package-gameplay.cjs. Exercise the actual deployment output.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'output/gameplay-site');
assert.deepEqual(fs.readFileSync(path.join(output, 'index.html')), fs.readFileSync(path.join(root, 'index.html')), 'Publish the real homepage unchanged');
for (const page of ['index.html', 'studies/index.html']) {
  const html = fs.readFileSync(path.join(output, page), 'utf8');
  for (const [, href] of html.matchAll(/href="([^"#]+)"/g)) {
    if (/^[a-z]+:/i.test(href)) continue;
    let target = path.resolve(output, path.dirname(page), href.split(/[?#]/)[0]);
    if (href.split(/[?#]/)[0].endsWith('/')) target = path.join(target, 'index.html');
    assert.ok(fs.existsSync(target), `${page}: missing packaged link ${href}`);
  }
}
for (const file of ['tools/mission-workshop/index.html', 'tests/tests.js', 'src/flight/flight-session.js']) {
  assert.ok(fs.existsSync(path.join(output, file)), `Missing browser dependency ${file}`);
}
assert.ok(!fs.existsSync(path.join(output, 'tools/package-gameplay.cjs')), 'Exclude offline authoring tools');
console.log('Published homepage, navigation, browser dependencies and offline-tool exclusion passed');

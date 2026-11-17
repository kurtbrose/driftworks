'use strict';
const {performance} = require('node:perf_hooks');
const assert = require('node:assert/strict');
const {createNation} = require('../experiments/habitat-nation.js');
const {createReactions} = require('../experiments/habitat-reactions.js');
const nation = createNation(), reactions = createReactions(nation);
const samples = [], started = performance.now();
for (let day = 0; day < 30; day++) {
  const start = day * 86400 + 28800, began = performance.now();
  const active = reactions.close({location: {hab: day * 7 % 250, kind: 'trolley', stop: 5, to: 6},
    start, end: start + 7200, seed: 1729 + day});
  assert.equal(active.retainedIndividualOutcomes, 0);
  const compact = reactions.advance(active.active.settledBy);
  assert.equal(compact.active, null); assert.ok(compact.retainedBytes < 500);
  if (global.gc) global.gc();
  samples.push({day: day + 1, affected: active.active.affected, activeBytes: active.retainedBytes,
    compactedBytes: compact.retainedBytes, compileMs: performance.now() - began,
    heapBytes: global.gc ? process.memoryUsage().heapUsed : null});
  if ((day + 1) % 5 === 0) console.log(JSON.stringify({progressDay: day + 1, ...samples.at(-1)}));
}
if (global.gc) {
  const lateHeap = samples.slice(5).map(s => s.heapBytes);
  assert.ok(Math.max(...lateHeap) - Math.min(...lateHeap) < 10000000, 'Post-compaction heap should plateau after warmup');
}
console.log(JSON.stringify({checks: 'passed', simulatedDays: 30, elapsedMs: performance.now() - started,
  peakActiveSerializedBytes: Math.max(...samples.map(s => s.activeBytes)),
  peakCompactedSerializedBytes: Math.max(...samples.map(s => s.compactedBytes)),
  gcAvailable: !!global.gc, totals: reactions.summary().totals, samples}, null, 2));

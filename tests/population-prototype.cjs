'use strict';
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {createPopulation} = require('../tools/population-prototype.cjs');
const before = process.memoryUsage().heapUsed, start = performance.now();
const pop = createPopulation();
const buildMs = performance.now() - start;
const heapDelta = process.memoryUsage().heapUsed - before;
assert.equal(pop.count, 50000000);
// Independent full resident scan checks the reverse index, including midnight.
for (const time of [0, 1, 299, 300, 86399, 86400, -1, 123456]) {
  const cohort = 43, expected = Array.from({length: 64}, () => []);
  for (let i = 0; i < 10000; i++) {
    const j = pop.resident(cohort * 10000 + i, time);
    if (j) expected[j.node].push(j);
  }
  for (let node = 0; node < 64; node++) {
    const sort = a => a.sort((x, y) => x.id - y.id);
    assert.deepEqual(sort(pop.query(cohort, node, time)), sort(expected[node]));
  }
}
const original = pop.query(43, 7, 30000)[0] || pop.query(43, 0, 0)[0];
assert.ok(original);
pop.override(original.id, {cohort: 8, node: 4, destinationCohort: 8, destinationNode: 9, start: -100, end: 200000});
assert.ok(!pop.query(original.cohort, original.node, 30000).some(j => j.id === original.id));
assert.ok(pop.query(8, 4, 30000).some(j => j.id === original.id));
assert.equal(pop.resident(original.id, 30000).destinationNode, 9);
pop.override(original.id, {cohort: 9, node: 5, start: 0, end: 10});
assert.ok(!pop.query(8, 4, 5).some(j => j.id === original.id));
assert.ok(pop.query(9, 5, 5).some(j => j.id === original.id));
assert.deepEqual(pop.resident(original.id, 200001), createPopulation().resident(original.id, 200001));
assert.throws(() => pop.resident(50000000, 0));
// Reproducible query workload spread over all cohorts, nodes and day boundaries.
const durations = []; let returned = 0;
for (let i = 0; i < 30000; i++) {
  const t = performance.now();
  returned += pop.query(i * 7919 % 5000, i * 17 % 64, i * 137).length;
  durations.push(performance.now() - t);
}
durations.sort((a, b) => a - b);
console.log(JSON.stringify({checks: 'passed', logicalResidents: pop.count, buildMs, heapDeltaBytes: heapDelta,
  queries: durations.length, returned, queryMedianMs: durations[15000], queryP99Ms: durations[29700], stats: pop.stats()}, null, 2));

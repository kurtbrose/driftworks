'use strict';
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {createNation} = require('../experiments/habitat-nation.js');
const {createFoodLoop} = require('../experiments/habitat-food.js');
const nation = createNation({mode: 'network'}), all = Array.from({length: 250}, (_, i) => i);
const national = createFoodLoop(nation, {habs: all});
national.advance(0); const initial = national.snapshot(), began = performance.now(); national.advance(86400); national.audit();
const full = national.snapshot();
assert.equal(full.totals.consumed - initial.totals.consumed, 50000000);
const nationalMs = performance.now() - began;
const pilot = createFoodLoop(nation); pilot.advance(0); const samples = [], start = performance.now();
for (let day = 0; day < 30; day++) {
  const t = day * 86400;
  // Production outage plus two interacting cargo queues, with varying durations.
  pilot.pauseFarm(0, t, t + 1800 + day % 4 * 600);
  pilot.closeLink(0, 1, t + 2400, t + 7200);
  pilot.closeLink(1, 2, t + 3600, t + 8400);
  const s = pilot.advance(t + 86400); pilot.audit();
  assert.equal(s.balance, 0); assert.ok(s.lots <= 5 * (256 + 2 * 144));
  if (global.gc) global.gc();
  samples.push({day: day + 1, lots: s.lots, records: s.provenanceRecords, services: s.serviceBatches,
    heapBytes: global.gc ? process.memoryUsage().heapUsed : null});
}
const serialized = pilot.checkpointBytes();
assert.ok(serialized < 10000000);
const pilotMs = performance.now() - start;
const nationalSamples = [], dynamicStart = performance.now();
for (let day = 0; day < 30; day++) {
  const t = (day + 1) * 86400;
  for (let r = 0; r < 10; r++) {
    const index = (day * 7 + r * 3) % 50, farm = Math.floor(index / 5) * 25 + index % 5 * 5;
    national.pauseFarm(farm, t, t + 1800 + (day + r) % 4 * 600);
    national.closeLink(farm, farm + 1, t + 2400, t + 7200);
    national.closeLink(farm + 1, farm + 2, t + 3600, t + 8400);
  }
  const s = national.advance(t + 86400); national.audit();
  assert.equal(s.balance, 0); assert.ok(s.lots <= 250 * (256 + 2 * 144));
  assert.ok(s.serviceBatches <= 250 * 144 * 2);
  if (global.gc) global.gc();
  nationalSamples.push({day: day + 1, lots: s.lots, records: s.provenanceRecords, services: s.serviceBatches,
    heapBytes: global.gc ? process.memoryUsage().heapUsed : null});
}
console.log(JSON.stringify({checks: 'passed', nationalMealsPerDay: 50000000, nationalMs,
  nationalLots: full.lots, nationalServices: full.serviceBatches, nationalRecords: full.provenanceRecords,
  pilotDays: 30, pilotMs, pilot: pilot.snapshot(),
  serializedPilotBytes: serialized, maxPilotLots: Math.max(...samples.map(s => s.lots)), samples,
  nationalDynamicDays: 30, nationalDynamicMs: performance.now() - dynamicStart,
  nationalDynamic: national.snapshot(), nationalCheckpointBytes: national.checkpointBytes(), nationalSamples,
  nationalDynamicOutcomes: Object.fromEntries(['produced', 'consumed', 'waste', 'requested', 'unserved'].map(k => [k, national.snapshot().totals[k] - full.totals[k]]))}, null, 2));

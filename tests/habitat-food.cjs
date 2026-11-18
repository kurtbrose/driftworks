'use strict';
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {createNation} = require('../experiments/habitat-nation.js');
const {createFoodLoop} = require('../experiments/habitat-food.js');
const DAY = 86400, nation = createNation({mode: 'network'}), counts = nation.activityCounts('socializing');
assert.equal(counts.reduce((q, row) => q + row.reduce((s, n) => s + n, 0), 0), 50000000);
for (const hab of [0, 4, 25, 249]) for (const bin of [0, 37, 78, 129, 143]) {
  const list = nation.activityEvents(hab, 'socializing', bin * 600, bin * 600 + 600);
  assert.equal(list.length, counts[hab][bin]);
  assert.equal(new Set(list.map(p => p.id)).size, list.length);
  for (const p of list.slice(0, 3)) assert.deepEqual(nation.resident(p.id, p.time).location, p.location);
}
let expandedCustomers = 0;
const aggregateNation = {...nation, activityEvents: (...args) => { expandedCustomers++; return nation.activityEvents(...args); }};
const loop = createFoodLoop(aggregateNation), initial = loop.advance(0), began = performance.now();
for (let t = 0; t <= DAY; t += 1237) loop.advance(t).balance === 0 || assert.fail('Conservation');
const ordinary = loop.advance(DAY); loop.audit();
const dayMs = performance.now() - began;
assert.equal(ordinary.totals.consumed - initial.totals.consumed, 1000000);
assert.equal(ordinary.totals.unserved - initial.totals.unserved, 0);
assert.equal(ordinary.retainedMealObjects, 0);
assert.equal(expandedCustomers, 0, 'Bulk food simulation must not enumerate its customers');
let checked = 0, firstObserved;
for (const s of loop.sampleServices(20)) {
  const p = loop.portion(s.firstPortion), customer = p.customer;
  assert.equal(p.state, 'eaten'); assert.equal(customer.time, s.time);
  assert.ok(p.history.some(e => e.type === 'cooking'));
  assert.ok(p.history.some(e => e.type === 'restaurant-delivery'));
  const meal = loop.meal(customer.id, Math.floor(s.window / DAY));
  assert.equal(meal.portion, p.id); assert.equal(meal.time, customer.time);
  assert.equal(meal.status, 'eaten'); assert.deepEqual(meal.location, customer.location);
  assert.ok(nation.query(customer.location, customer.time).people.some(x => x.id === customer.id));
  if (!firstObserved) firstObserved = loop.remember(p.id);
  checked++;
}
assert.ok(expandedCustomers > 0, 'Tracing materializes only requested customer ranks');
assert.deepEqual(loop.sampleServices(0), []);
assert.throws(() => loop.sampleServices(-1));
assert.throws(() => loop.portion(firstObserved.id, NaN));
// Shortages are physical outcomes: missing production causes unmet restaurant
// requests. Overlapping directed cargo closures also create real queues.
const damaged = createFoodLoop(nation); damaged.advance(0);
damaged.pauseFarm(0, 0, 7200); damaged.closeLink(0, 1, 3600, 10800); damaged.closeLink(1, 2, 4800, 12000);
let maxQueued = 0;
for (let t = 0; t <= 2 * DAY; t += 1200) {
  const s = damaged.advance(t); maxQueued = Math.max(maxQueued, s.inventory.freightQueue); damaged.audit();
}
assert.ok(damaged.snapshot().totals.unserved > 0); assert.ok(maxQueued > 0);
for (const s of damaged.sampleServices(10)) for (const id of [s.firstPortion, s.lastPortion]) {
  const p = damaged.portion(id), m = damaged.meal(p.customer.id, Math.floor(s.window / DAY));
  assert.equal(m.portion, id); assert.equal(m.time, p.customer.time);
}
// Recent meals must retain their causal source even when the farm production
// predates the history checkpoint. Never leave a serving with a dangling lot.
for (const s of damaged.sampleServices(10000)) for (const id of [s.firstPortion, s.lastPortion]) {
  const p = damaged.portion(id);
  assert.equal(p.customer.time, s.time);
}
const slow = createFoodLoop(nation, {habs: [1, 2], linkCapacity: 500});
slow.advance(DAY); slow.audit();
assert.ok(slow.snapshot().totals.consumed > 0);
for (const s of slow.sampleServices(5)) {
  const p = slow.portion(s.lastPortion);
  assert.ok(p.history.filter(e => e.type === 'freight').every(e => e.count <= 500));
  assert.equal(slow.meal(p.customer.id, Math.floor(s.window / DAY)).portion, p.id);
}
// Extended blockage exercises finite pipeline admission, expiry and waste.
const blocked = createFoodLoop(nation, {habs: [1], start: 0, linkCapacity: 100});
blocked.closeLink(0, 1, 0, 4 * DAY);
for (let day = 1; day <= 4; day++) { const s = blocked.advance(day * DAY); blocked.audit(); assert.ok(s.inventory.freightQueue <= 100000); }
assert.ok(blocked.snapshot().totals.waste > 0); assert.ok(blocked.snapshot().totals.blockedProduction > 0);
// Completed history compacts, while an explicitly observed portion survives as
// a small copied fact. Internal state cannot be replayed before its checkpoint.
loop.advance(4 * DAY); loop.audit();
assert.throws(() => loop.portion(firstObserved.id), /retained/);
assert.equal(loop.observations()[0].id, firstObserved.id);
assert.throws(() => loop.advance(0), /monotonic/);
assert.throws(() => createFoodLoop(nation, {habs: [0, 0]}));
assert.throws(() => loop.pauseFarm(0, 0, 1), /future/);
assert.throws(() => loop.pauseFarm(1, 5 * DAY, 6 * DAY), /farm/);
console.log(JSON.stringify({checks: 'passed', dayMeals: 1000000, dayMs, traceChecks: checked,
  ordinary: {lots: ordinary.lots, serviceBatches: ordinary.serviceBatches, provenanceRecords: ordinary.provenanceRecords},
  disrupted: damaged.snapshot().totals, maxQueued, blocked: blocked.snapshot().totals,
  retainedCheckpointBytes: loop.checkpointBytes()}, null, 2));

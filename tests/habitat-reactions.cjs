'use strict';
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {createNation} = require('../experiments/habitat-nation.js');
const {createReactions} = require('../experiments/habitat-reactions.js');
const nation = createNation(), reactions = createReactions(nation);
const location = {hab: 0, kind: 'trolley', stop: 5, to: 6};
const start = 28800, end = 36000, begun = performance.now();
const s = reactions.close({location, start, end});
const compileMs = performance.now() - begun;
assert.ok(s.active.affected > 10000);
assert.equal(s.active.waited + s.active.walked + s.active.cancelled, s.active.affected);
assert.equal(s.retainedIndividualOutcomes, 0);
assert.ok(s.retainedBytes < 20000);
assert.throws(() => reactions.close({location, start, end}), /Settle/);
const visits = nation.visits(location, start, end);
assert.ok(visits.length > 0);
assert.equal(new Set(visits.map(v => v.id + ':' + v.entry)).size, visits.length);
// Entry enumeration has exact half-open boundaries, not occupancy sampling.
const first = visits[0];
assert.ok(nation.visits(location, first.entry, first.entry + 0.1).some(v => v.id === first.id));
assert.ok(!nation.visits(location, first.entry - 0.1, first.entry).some(v => v.id === first.id));
const affected = reactions.inspect();
assert.equal(new Set(affected.map(v => v.id)).size, s.active.affected);
let served = 0, previous = 0;
for (const d of s.active.departures) {
  assert.equal(d.first, previous); assert.ok(d.end - d.first <= s.active.capacity);
  assert.ok(d.time >= end); previous = d.end; served += d.end - d.first;
}
assert.equal(served, s.active.waited);
let admitted = 0, boarded = 0;
for (const flow of s.active.flows) {
  admitted += flow.wait;
  boarded += s.active.departures.filter(d => d.time === flow.start + 120).reduce((n, d) => n + d.end - d.first, 0);
  assert.equal(flow.queue, admitted - boarded);
  assert.ok(flow.queue >= 0);
}
// Sample all three choices and verify the whole modified itinerary, rather than
// testing only the response label. Plans remain contiguous through home recovery.
const sample = [];
for (const mode of ['wait', 'walk', 'cancel']) {
  const entries = affected.filter(v => v.mode === mode);
  assert.ok(entries.length > 0);
  for (let i = 0; i < 5; i++) sample.push(entries[Math.floor(i * entries.length / 5)]);
}
const checkTime = 32400, queries = new Map();
for (const v of sample) {
  let day = Math.floor(v.entry / 86400), baseline = nation.itinerary(v.id, day);
  if (baseline[0].start > v.entry) { day--; baseline = nation.itinerary(v.id, day); }
  const revised = reactions.itinerary(v.id, day);
  assert.equal(revised[0].start, baseline[0].start);
  assert.equal(revised.at(-1).end, baseline.at(-1).end);
  assert.deepEqual(revised.at(-1).location, baseline.at(-1).location);
  for (let i = 1; i < revised.length; i++) assert.equal(revised[i - 1].end, revised[i].start);
  const p = reactions.resident(v.id, checkTime), k = JSON.stringify(p.location);
  if (!queries.has(k)) queries.set(k, {location: p.location, expected: []});
  queries.get(k).expected.push(p);
  assert.deepEqual(reactions.resident(v.id, s.active.settledBy), nation.resident(v.id, s.active.settledBy));
}
let slowestQueryMs = 0;
for (const {location: loc, expected} of queries.values()) {
  const t = performance.now(), q = reactions.query(loc, checkTime);
  slowestQueryMs = Math.max(slowestQueryMs, performance.now() - t);
  assert.equal(new Set(q.people.map(p => p.id)).size, q.count);
  for (const p of expected) assert.deepEqual(q.people.find(other => other.id === p.id), p);
}
// Nobody enters the broken section while closed; walkers use a distinct edge.
assert.equal(reactions.query(location, checkTime, {limit: 0}).count, 0);
for (const minutes of [15, 30, 90, 105, 119]) assert.equal(reactions.query(location, start + minutes * 60, {limit: 0}).count, 0);
const walked = reactions.query({...location, kind: 'pedestrian'}, checkTime);
assert.ok(walked.count > 0);
const waiting = reactions.query({hab: 0, kind: 'trolley-platform', stop: 5}, checkTime);
assert.ok(waiting.people.some(p => p.activity === 'waiting for disruption recovery'));
// Observed facts are explicit bounded test samples; compaction does not erase them.
nation.remember(sample[0].id, {time: checkTime, activity: reactions.resident(sample[0].id, checkTime).activity});
const compacted = reactions.advance(s.active.settledBy);
assert.equal(compacted.active, null);
assert.ok(compacted.retainedBytes < 500);
assert.equal(nation.facts(sample[0].id).length, 1);
assert.throws(() => reactions.resident(sample[0].id, checkTime), /checkpoint/);
const invalid = createReactions(nation);
assert.throws(() => invalid.close({location, start, end, capacity: 1}), /Capacity/);
assert.equal(invalid.summary().active, null);
console.log(JSON.stringify({checks: 'passed', compileMs, affected: s.active.affected,
  waited: s.active.waited, walked: s.active.walked, cancelled: s.active.cancelled,
  retainedBytes: s.retainedBytes, compactedBytes: compacted.retainedBytes,
  sharedArrivalBins: s.active.flows.length, sharedDepartures: s.active.departures.length,
  slowestQueryMs, sampledResidents: sample.length}, null, 2));

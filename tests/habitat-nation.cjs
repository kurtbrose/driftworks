'use strict';
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {createNation} = require('../experiments/habitat-nation.js');
const before = process.memoryUsage();
const nation = createNation();
const after = process.memoryUsage();
assert.equal(nation.count, 50000000);
const signature = p => JSON.stringify(p);
const locations = new Map();
let samples = 0, crossHab = 0;
// Sample every cohort, with itineraries crossing midnight, and inspect every
// segment boundary for 120 residents. Queries must recover the exact resident.
for (let c = 0; c < 5000; c++) {
  const id = c * 10000 + c * 7919 % 10000;
  const time = c * 197 - 86400;
  const p = nation.resident(id, time);
  assert.ok(p.progress >= 0 && p.progress < 1);
  locations.set(signature(p.location), p.location);
  if (c < 120) {
    const plan = nation.itinerary(id, -1);
    assert.equal(plan.at(-1).end - plan[0].start, 86400);
    for (let i = 0; i < plan.length; i++) {
      const leg = plan[i];
      if (i) assert.equal(plan[i - 1].end, leg.start);
      for (const t of [leg.start, leg.end - 0.01]) {
        const person = nation.resident(id, t);
        assert.deepEqual(person.location, leg.location);
        assert.equal(person.activity, leg.activity);
        const q = nation.query(person.location, t);
        assert.equal(q.people.filter(p => p.id === id).length, 1);
        assert.deepEqual(q.people.find(p => p.id === id), person);
        samples++;
      }
      if (leg.location.kind === 'zero-g') crossHab++;
    }
  }
}
assert.ok(crossHab > 0);
// Independent exhaustive scan of a whole hab for a stationary place, then compare
// indexed results including arrivals from the four neighboring habs.
const target = {hab: 0, kind: 'work', deck: 7, stop: 1, sector: 3};
const neighborHabs = [0, 1, 24, 25, 225];
const expected = [];
for (const hab of neighborHabs) for (let i = 0; i < 200000; i++) {
  const p = nation.resident(hab * 200000 + i, 43200);
  if (signature(p.location) === signature(target)) expected.push(p.id);
}
const actual = nation.query(target, 43200);
assert.deepEqual(actual.people.map(p => p.id).sort((a, b) => a - b), expected.sort((a, b) => a - b));
assert.equal(nation.query(target, 43200, {limit: 0}).count, actual.count);
assert.equal(nation.query(target, 43200, {limit: 0}).people.length, 0);
// Cohorts are compression groups, not separate crowds. Independently inspect IDs
// to prove actual simultaneous co-presence, including incoming commuters.
const mixingCases = [
  {location: {hab: 0, kind: 'social', deck: 7, stop: 1, sector: 3}, time: 39600, groups: 12, homes: 1},
  {location: {hab: 0, kind: 'work', deck: 7, stop: 1, sector: 3}, time: 0, groups: 20, homes: 5},
  {location: {hab: 0, kind: 'trolley', stop: 5, to: 6}, time: 7200, groups: 20, homes: 1},
  {location: {hab: 0, kind: 'roto'}, time: 3600, groups: 20, homes: 5},
  {location: {hab: 0, kind: 'zero-g', direction: 0}, time: 7200, groups: 15, homes: 2}
];
const mixing = mixingCases.map(c => {
  const q = nation.query(c.location, c.time);
  const groups = new Set(q.people.map(p => Math.floor(p.id / 10000) % 20));
  const homes = new Set(q.people.map(p => Math.floor(p.id / 200000)));
  assert.ok(groups.size >= c.groups, 'Shared place must mix template groups');
  assert.ok(homes.size >= c.homes, 'Shared place must include expected home habitats');
  assert.equal(new Set(q.people.map(p => p.id)).size, q.count);
  assert.deepEqual(q.mixing, {homeHabitats: homes.size, templateGroups: groups.size});
  assert.deepEqual(nation.query(c.location, c.time, {limit: 1}).mixing, q.mixing);
  return {kind: c.location.kind, count: q.count, ...q.mixing};
});
// Observation copies, relocation suppression, replacement, and half-open expiry.
const id = 1234567, time = 43200, baseline = nation.resident(id, time);
const fact = {time, seen: baseline.location}; nation.remember(id, fact); fact.time = 0;
assert.equal(nation.facts(id)[0].time, time);
const moved = {hab: 249, kind: 'hub'};
nation.override(id, {start: time, end: time + 60, location: moved, destination: moved, activity: 'meeting the player'});
assert.ok(!nation.query(baseline.location, time).people.some(p => p.id === id));
assert.ok(nation.query(moved, time).people.some(p => p.id === id));
assert.deepEqual(nation.resident(id, time + 60).location, nation.itinerary(id).find(s => modTime(time + 60 - s.start) < s.end - s.start).location);
function modTime(t) { return ((t % 86400) + 86400) % 86400; }
nation.override(id, {start: time, end: time + 60, location: {...moved, hab: 248}, destination: moved, activity: 'meeting elsewhere'});
assert.ok(!nation.query(moved, time).people.some(p => p.id === id));
assert.throws(() => nation.resident(50000000, 0));
assert.throws(() => nation.query({hab: -1, kind: 'hub'}, 0));
assert.throws(() => nation.query(moved, NaN));
const durations = [], queryLocations = [...locations.values()];
let returned = 0, candidates = 0;
for (let i = 0; i < 10000; i++) {
  const location = queryLocations[i % queryLocations.length];
  const t = performance.now();
  const q = nation.query(location, i * 137);
  durations.push(performance.now() - t); returned += q.count; candidates += q.candidates;
}
durations.sort((a, b) => a - b);
const dense = [];
for (let h = 0; h < 24; h++) {
  const t = performance.now(), q = nation.query({hab: 0, kind: 'roto'}, h * 3600);
  dense.push({hour: h, count: q.count, candidates: q.candidates, ms: performance.now() - t});
}
const commute = {local: [], crossHab: []};
for (let id = 0; id < 10000; id++) {
  const plan = nation.itinerary(id), work = plan.find(s => s.activity === 'working');
  const minutes = (work.start - plan[0].start) / 60;
  commute[work.location.hab === 0 ? 'local' : 'crossHab'].push(minutes);
}
assert.equal(commute.crossHab.length, 1500);
const commuteSummary = Object.fromEntries(Object.entries(commute).map(([k, values]) => {
  values.sort((a, b) => a - b);
  return [k, {templates: values.length, medianMinutes: values[Math.floor(values.length / 2)], p95Minutes: values[Math.floor(values.length * .95)]}];
}));
console.log(JSON.stringify({checks: 'passed', segmentBoundaryChecks: samples, crossHabSegments: crossHab,
  stats: nation.stats(), heapDeltaBytes: after.heapUsed - before.heapUsed,
  arrayBufferDeltaBytes: after.arrayBuffers - before.arrayBuffers,
  queries: durations.length, returned, candidates,
  queryMedianMs: durations[5000], queryP99Ms: durations[9900],
  busiestRotoSample: dense.reduce((a, b) => a.count > b.count ? a : b), commute: commuteSummary, mixing}, null, 2));

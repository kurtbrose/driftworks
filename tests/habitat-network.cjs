'use strict';
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {createNation} = require('../experiments/habitat-nation.js');
const nation = createNation({mode: 'network'}), graph = nation.network();
assert.equal(graph.nodes.length, 250); assert.equal(graph.links.length, 750);
const adjacency = Array.from({length: 250}, () => new Set());
for (const e of graph.links) { adjacency[e.from].add(e.to); adjacency[e.to].add(e.from); }
assert.ok(adjacency.every(a => a.size === 6));
const reached = new Set([0]), queue = [0];
for (const hab of queue) for (const next of adjacency[hab]) if (!reached.has(next)) { reached.add(next); queue.push(next); }
assert.equal(reached.size, 250);
assert.ok(new Set(graph.nodes.map(p => p.z)).size > 1);
let multiHop = 0, fullStack = 0, remoteSocial = 0, checked = 0;
const selected = [], queryTimes = [];
const shift = (hab, step) => ((hab % 25 + step[0]) % 25 + 25) % 25 + 25 * (((Math.floor(hab / 25) + step[1]) % 10 + 10) % 10);
for (let c = 0; c < 5000; c++) {
  const id = c * 10000 + c * 7919 % 10000, t = c * 197 - 86400;
  const p = nation.resident(id, t);
  assert.ok(p.progress >= 0 && p.progress < 1);
  if (c >= 80) continue;
  const plan = nation.itinerary(id, -1), modes = new Set(plan.map(s => s.location.kind));
  if (['walk', 'deck-lift', 'trolley', 'radial', 'roto', 'hub', 'zero-g'].every(k => modes.has(k))) fullStack++;
  if (plan.find(s => s.activity === 'socializing').location.hab !== Math.floor(id / 200000)) remoteSocial++;
  for (let i = 0; i < plan.length; i++) {
    const leg = plan[i];
    if (i) assert.equal(plan[i - 1].end, leg.start);
    if (leg.location.kind === 'zero-g') {
      const expected = shift(leg.location.hab, graph.steps[leg.location.direction]);
      assert.equal(plan[i + 1].location.hab, expected, 'Link endpoint must equal transfer/arrival hub');
      if (plan[i + 1].location.kind === 'hub') multiHop++;
    }
    for (const t of [leg.start, leg.end - 0.01]) {
      const person = nation.resident(id, t), begin = performance.now(), q = nation.query(person.location, t);
      queryTimes.push(performance.now() - begin);
      assert.deepEqual(q.people.find(p => p.id === id), person);
      assert.equal(q.people.filter(p => p.id === id).length, 1); checked++;
    }
  }
  if (plan.some(s => s.location.kind === 'zero-g')) selected.push(id);
}
assert.ok(fullStack > 10); assert.ok(multiHop > 10); assert.ok(remoteSocial > 5);
// Public transport and venues share people from multiple origins and groups.
const places = [
  {hab: 0, kind: 'social', deck: 7, stop: 1, sector: 3},
  {hab: 0, kind: 'trolley', stop: 5, to: 6},
  {hab: 0, kind: 'hub'}, {hab: 0, kind: 'zero-g', direction: 4}
];
const mixing = places.map(location => {
  let best = {count: 0, mixing: {homeHabitats: 0, templateGroups: 0}};
  for (let hour = 0; hour < 24; hour++) {
    const q = nation.query(location, hour * 3600 + 137);
    if (q.mixing.homeHabitats > best.mixing.homeHabitats) best = q;
  }
  assert.ok(best.mixing.homeHabitats >= 3, location.kind + ' must mix origins');
  assert.ok(best.mixing.templateGroups >= 10, location.kind + ' must mix compression groups');
  return {kind: location.kind, count: best.count, ...best.mixing};
});
const developed = createNation({mode: 'network', jobsDistrictHab: 2});
const before = nation.economy(), after = developed.economy();
for (const rows of [before, after]) for (const field of ['assignedWorkers', 'shoppingVisits', 'socialVisits']) assert.equal(rows.reduce((sum, r) => sum + r[field], 0), 50000000);
assert.ok(after[2].assignedWorkers > before[2].assignedWorkers + 50000);
assert.ok(after[2].shoppingVisits > before[2].shoppingVisits + 50000);
// IDs remain stable; an actual worker's route and shopping destination respond.
let reassigned = 0, incomingOrigins = new Set();
for (let hab = 0; hab < 5; hab++) {
  for (let slot = 0; slot < 10000; slot += 200) {
    const id = hab * 200000 + slot * 7919 % 10000;
    const plan = developed.itinerary(id), work = plan.find(s => s.activity === 'working'), shop = plan.find(s => s.activity === 'shopping');
    assert.equal(work.location.hab, 2); assert.equal(shop.location.hab, 2);
    assert.equal(plan.at(-1).location.hab, hab); incomingOrigins.add(hab);
    for (const leg of plan) {
      const p = developed.resident(id, leg.start), q = developed.query(p.location, leg.start);
      assert.deepEqual(q.people.find(p => p.id === id), p);
    }
    if (nation.itinerary(id).find(s => s.activity === 'working').location.hab !== 2) reassigned++;
  }
}
assert.equal(incomingOrigins.size, 5); assert.ok(reassigned > 100);
// Independently scan one complete compression group in every home habitat.
// This catches phantom occupants from inactive assignment profiles, not just
// failures to recover the expected sampled resident.
const target = {hab: 2, kind: 'work', deck: 7, stop: 1, sector: 3}, expected = [];
const placeKey = p => JSON.stringify([p.hab, p.kind, p.deck, p.stop, p.sector, p.to, p.direction]);
for (let home = 0; home < 250; home++) for (let i = 0; i < 10000; i++) {
  const p = developed.resident(home * 200000 + i, 43200);
  if (placeKey(p.location) === placeKey(target)) expected.push(p.id);
}
assert.deepEqual(developed.query(target, 43200).people.filter(p => Math.floor(p.id / 10000) % 20 === 0).map(p => p.id).sort((a, b) => a - b), expected.sort((a, b) => a - b));
// Far-away profiles keep identical daily lives; scenario changes are regional.
assert.deepEqual(developed.itinerary(100 * 200000 + 1729), nation.itinerary(100 * 200000 + 1729));
queryTimes.sort((a, b) => a - b);
console.log(JSON.stringify({checks: 'passed', graph: {nodes: 250, links: 750, degree: 6},
  boundaryChecks: checked, sampledFullStackTravelers: fullStack, sampledHubTransfers: multiHop,
  sampledRemoteSocialVisits: remoteSocial, mixing, nation: nation.stats(), developed: developed.stats(),
  jobsDistrict: {before: before[2], after: after[2]},
  queryMedianMs: queryTimes[Math.floor(queryTimes.length / 2)], queryP99Ms: queryTimes[Math.floor(queryTimes.length * .99)]}, null, 2));

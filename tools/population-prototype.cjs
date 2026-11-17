'use strict';

// Experimental logical population. No dependency on the flight runtime.
const DAY = 86400, SIZE = 10000, NODES = 64;
const mod = (n, d) => ((n % d) + d) % d;
function createPopulation(cohorts = 5000) {
  if (!Number.isInteger(cohorts) || cohorts < 2 || cohorts > 5000) throw Error('Invalid cohort count');
  const routes = [], index = Array.from({length: NODES}, () => []);
  const exceptions = new Map(), exceptionIndex = new Map();
  // Template route records: slot, start second, duration, source, destination,
  // destination cohort offset. Node 0 is the inter-hab transfer concourse.
  function add(slot, start, from, to, offset = 0) {
    const duration = offset ? 900 : 120 + mod(to - from, NODES) * 15;
    const route = {slot, start, duration, from, to, offset};
    const i = routes.push(route) - 1;
    index[from].push(i);
  }
  for (let slot = 0; slot < SIZE; slot++) {
    const home = slot % NODES, work = (slot * 13 + 7) % NODES;
    const shop = (home + 3) % NODES, social = (home + 11) % NODES;
    const shift = Math.floor(slot / 1250) * 10800;
    const start = mod(shift + (slot % 1250) * 3, DAY);
    add(slot, start, home, work);
    add(slot, mod(start + 30000, DAY), work, shop);
    add(slot, mod(start + 33000, DAY), shop, social);
    add(slot, mod(start + 36000, DAY), social, home);
  }
  // Departure buckets avoid scanning every journey for a spatial query.
  const buckets = index.map(ids => {
    const bins = Array.from({length: 288}, () => []);
    for (const i of ids) {
      const r = routes[i];
      for (let b = Math.floor(r.start / 300); b <= Math.floor((r.start + r.duration - 1) / 300); b++) bins[b % 288].push(i);
    }
    return bins;
  });
  const phase = c => mod(c * 137, 1800);
  const rotate = c => mod(c * 17, NODES);
  // Multiplication by 7919 permutes 10,000 slots; 7679 is its inverse.
  const idFor = (c, slot) => c * SIZE + mod(slot * 7919 + c * 37, SIZE);
  function decode(id) {
    if (!Number.isInteger(id) || id < 0 || id >= cohorts * SIZE) throw Error('Invalid resident ID');
    const c = Math.floor(id / SIZE);
    return {c, slot: mod((id % SIZE - c * 37) * 7679, SIZE)};
  }
  function journey(c, r, time) {
    const elapsed = mod(time - phase(c) - r.start, DAY);
    if (elapsed >= r.duration) return null;
    return {id: idFor(c, r.slot), cohort: c, node: mod(r.from + rotate(c), NODES),
      destinationCohort: mod(c + r.offset, cohorts), destinationNode: mod(r.to + rotate(mod(c + r.offset, cohorts)), NODES),
      progress: elapsed / r.duration};
  }
  function resident(id, time) {
    if (!Number.isFinite(time)) throw Error('Invalid time');
    const {c, slot} = decode(id);
    const e = exceptions.get(id);
    if (e && time >= e.start && time < e.end) return {...e, id, progress: (time - e.start) / (e.end - e.start)};
    for (const r of routesBySlot[slot]) {
      const j = journey(c, r, time);
      if (j) return j;
    }
    return null;
  }
  const routesBySlot = Array.from({length: SIZE}, () => []);
  for (const r of routes) routesBySlot[r.slot].push(r);
  function query(cohort, node, time) {
    if (!Number.isInteger(cohort) || cohort < 0 || cohort >= cohorts || !Number.isInteger(node) || node < 0 || node >= NODES || !Number.isFinite(time)) throw Error('Invalid query');
    const localTime = mod(time - phase(cohort), DAY);
    const ids = buckets[mod(node - rotate(cohort), NODES)][Math.floor(localTime / 300)];
    const result = [];
    for (const i of ids) {
      const r = routes[i], id = idFor(cohort, r.slot), e = exceptions.get(id);
      if (e && time >= e.start && time < e.end) continue;
      const j = journey(cohort, r, time);
      if (j) result.push(j);
    }
    const overrides = exceptionIndex.get(cohort * NODES + node);
    if (overrides) for (const id of overrides) {
      const e = exceptions.get(id);
      if (time >= e.start && time < e.end) result.push(resident(id, time));
    }
    return result;
  }
  function override(id, e) {
    decode(id);
    if (!(Number.isFinite(e.start) && Number.isFinite(e.end) && e.end > e.start) || !Number.isInteger(e.cohort) || e.cohort < 0 || e.cohort >= cohorts || !Number.isInteger(e.node) || e.node < 0 || e.node >= NODES) throw Error('Invalid exception');
    const old = exceptions.get(id);
    if (old) exceptionIndex.get(old.cohort * NODES + old.node).delete(id);
    exceptions.set(id, {...e});
    const key = e.cohort * NODES + e.node;
    if (!exceptionIndex.has(key)) exceptionIndex.set(key, new Set());
    exceptionIndex.get(key).add(id);
  }
  return {count: cohorts * SIZE, query, resident, override,
    stats: () => ({templates: SIZE, cohorts, routes: routes.length, bucketReferences: buckets.reduce((n, bins) => n + bins.reduce((s, b) => s + b.length, 0), 0), exceptions: exceptions.size})};
}
module.exports = {createPopulation};

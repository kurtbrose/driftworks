(function (root) {
  'use strict';
  const DAY = 86400, TEMPLATES = 10000, GROUPS = 20, WIDTH = 25, HEIGHT = 10;
  const mod = (n, d) => ((n % d) + d) % d;
  const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const shiftHab = (hab, dx, dy) => mod(hab % WIDTH + dx, WIDTH) + WIDTH * mod(Math.floor(hab / WIDTH) + dy, HEIGHT);
  const key = p => [p.kind, p.deck ?? -1, p.stop ?? -1, p.sector ?? -1, p.to ?? -1, p.direction ?? -1].join(':');
  function transform(p, group, inverse = false) {
    const q = {...p};
    if (group % 2) {
      if (q.stop !== undefined) q.stop = 10 - q.stop;
      if (q.to !== undefined) q.to = 10 - q.to;
    }
    if (q.sector !== undefined) q.sector = mod(q.sector + (inverse ? -1 : 1) * group * 3, 8);
    return q;
  }
  function createNation() {
    const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const locations = [], locationIds = new Map(), lookup = new Map(), records = [], plans = [];
    const remembered = new Map(), overrides = new Map(), overrideIndex = new Map();
    function intern(p, offset) {
      const base = key(p), full = base + ':' + offset.join(',');
      if (locationIds.has(full)) return locationIds.get(full);
      const id = locations.length;
      locations.push({...p, dx: offset[0], dy: offset[1]}); locationIds.set(full, id);
      if (!lookup.has(base)) lookup.set(base, []);
      lookup.get(base).push(id);
      return id;
    }
    function address(slot, purpose) {
      const n = mod(slot * [1, 13, 7, 17][purpose] + [0, 347, 71, 193][purpose], TEMPLATES);
      return {kind: ['home', 'work', 'shop', 'social'][purpose], deck: n % 10,
        stop: Math.floor(n / 10) % 11, sector: Math.floor(n / 110) % 8};
    }
    function workOffset(slot) { return slot % 20 < 3 ? directions[Math.floor(slot / 20) % 4] : [0, 0]; }
    function build(slot) {
      const plan = [], start = Math.floor(slot / 3334) * 28800 + (slot % 3334) % 3600;
      let t = start;
      const addresses = [0, 1, 2, 3].map(p => address(slot, p));
      const offsets = [[0, 0], workOffset(slot), [0, 0], [0, 0]];
      function segment(p, offset, seconds, activity, target) {
        if (seconds <= 0) return;
        const i = records.length;
        records.push({slot, start: mod(t, DAY), duration: seconds, location: intern(p, offset), activity, target});
        plan.push(i); t += seconds;
      }
      function wait(p, offset, headway, target) { segment(p, offset, mod(-t, headway), 'waiting', target); }
      function vertical(deck, stop, offset, down, target) {
        if (deck === 0) return;
        const p = {kind: 'deck-lift', deck, stop};
        wait(p, offset, 60, target);
        segment(p, offset, 15 + deck * 5, down ? 'descending to deck' : 'ascending to trolley', target);
      }
      function trolley(from, to, offset, target) {
        if (from === to) return;
        wait({kind: 'trolley-platform', stop: from}, offset, 120, target);
        const sign = Math.sign(to - from);
        for (let s = from; s !== to; s += sign) segment({kind: 'trolley', stop: s, to: s + sign}, offset, 62, 'riding trolley', target);
      }
      function radial(offset, outward, target) {
        wait({kind: 'radial-platform'}, offset, 60, target);
        segment({kind: 'radial'}, offset, 60, outward ? 'hub to rim' : 'rim to hub', target);
      }
      function roto(offset, inward, target) {
        wait({kind: 'roto-platform'}, offset, 120, target);
        segment({kind: 'roto'}, offset, 120, inward ? 'entering rotation' : 'leaving rotation', target);
      }
      function trip(from, to) {
        const a = addresses[from], b = addresses[to], ao = offsets[from], bo = offsets[to];
        segment({...a, kind: 'walk'}, ao, Math.ceil((60 + slot % 241) / 1.3), 'walking to access', to);
        vertical(a.deck, a.stop, ao, false, to);
        if (ao[0] !== bo[0] || ao[1] !== bo[1]) {
          trolley(a.stop, 5, ao, to); radial(ao, false, to); roto(ao, false, to);
          const dx = bo[0] - ao[0], dy = bo[1] - ao[1];
          const direction = directions.findIndex(d => d[0] === dx && d[1] === dy);
          wait({kind: 'hub'}, ao, 300, to);
          segment({kind: 'zero-g', direction}, ao, 180, 'crossing zero-G link', to);
          roto(bo, true, to); radial(bo, true, to); trolley(5, b.stop, bo, to);
        } else trolley(a.stop, b.stop, ao, to);
        vertical(b.deck, b.stop, bo, true, to);
        segment({...b, kind: 'walk'}, bo, Math.ceil((60 + (slot * 17) % 241) / 1.3), 'walking to destination', to);
      }
      trip(0, 1); segment(addresses[1], offsets[1], 8 * 3600, 'working', 1);
      trip(1, 2); segment(addresses[2], offsets[2], 1800, 'shopping', 2);
      trip(2, 3); segment(addresses[3], offsets[3], 3600, 'socializing', 3);
      trip(3, 0);
      if (t - start >= DAY) throw Error('Daily plan exceeds one day');
      segment(addresses[0], offsets[0], DAY - (t - start), 'at home / sleeping', 0);
      plans.push(plan);
    }
    for (let slot = 0; slot < TEMPLATES; slot++) build(slot);
    // CSR indexes: one packed list of segment IDs per location / five-minute bucket.
    const counts = new Uint32Array(locations.length * 288);
    function eachBucket(r, fn) {
      const last = Math.floor((r.start + r.duration - 0.000001) / 300);
      for (let b = Math.floor(r.start / 300); b <= last; b++) fn(r.location * 288 + b % 288);
    }
    for (const r of records) eachBucket(r, b => counts[b]++);
    const offsets = new Uint32Array(counts.length + 1);
    for (let b = 0; b < counts.length; b++) offsets[b + 1] = offsets[b] + counts[b];
    const members = new Uint32Array(offsets[offsets.length - 1]);
    counts.fill(0);
    records.forEach((r, i) => eachBucket(r, b => { members[offsets[b] + counts[b]++] = i; }));
    const builtMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - started;
    const phase = (hab, group) => mod(hab * 7 + group * 11, 12) * 600;
    const idFor = (hab, group, slot) => (hab * GROUPS + group) * TEMPLATES + mod(slot * 7919 + group * 37, TEMPLATES);
    function decode(id) {
      if (!Number.isInteger(id) || id < 0 || id >= 50000000) throw Error('Invalid resident ID');
      const cohort = Math.floor(id / TEMPLATES), group = cohort % GROUPS;
      return {hab: Math.floor(cohort / GROUPS), group, slot: mod((id % TEMPLATES - group * 37) * 7679, TEMPLATES)};
    }
    function place(location, hab, group) {
      const {dx, dy, ...p} = locations[location];
      return {hab: shiftHab(hab, dx, dy), ...transform(p, group)};
    }
    function destination(slot, purpose, hab, group) {
      const d = purpose === 1 ? workOffset(slot) : [0, 0];
      return {hab: shiftHab(hab, ...d), ...transform(address(slot, purpose), group)};
    }
    function materialize(r, hab, group, time) {
      const elapsed = mod(time - phase(hab, group) - r.start, DAY);
      if (elapsed >= r.duration) return null;
      return {id: idFor(hab, group, r.slot), activity: r.activity, location: place(r.location, hab, group),
        destination: destination(r.slot, r.target, hab, group), progress: elapsed / r.duration,
        remaining: r.duration - elapsed};
    }
    function resident(id, time) {
      if (!Number.isFinite(time)) throw Error('Invalid time');
      const {hab, group, slot} = decode(id), e = overrides.get(id);
      if (e && time >= e.start && time < e.end) return {id, activity: e.activity, location: {...e.location}, destination: {...e.destination}, progress: (time - e.start) / (e.end - e.start), remaining: e.end - time};
      for (const i of plans[slot]) {
        const person = materialize(records[i], hab, group, time);
        if (person) return person;
      }
      throw Error('Uncovered schedule');
    }
    function validateLocation(p) {
      if (!p || !Number.isInteger(p.hab) || p.hab < 0 || p.hab >= 250 || typeof p.kind !== 'string') throw Error('Invalid location');
      for (const [field, max] of [['deck', 10], ['stop', 11], ['sector', 8], ['to', 11], ['direction', 4]]) {
        if (p[field] !== undefined && (!Number.isInteger(p[field]) || p[field] < 0 || p[field] >= max)) throw Error('Invalid location');
      }
    }
    function query(location, time, options = {}) {
      validateLocation(location);
      if (!Number.isFinite(time)) throw Error('Invalid time');
      const result = [], limit = options.limit ?? Infinity;
      if (!(limit === Infinity || Number.isInteger(limit) && limit >= 0)) throw Error('Invalid limit');
      let count = 0, candidates = 0;
      const homeHabitats = new Set(), templateGroups = new Set();
      function includeOrigin(id) {
        homeHabitats.add(Math.floor(id / 200000));
        templateGroups.add(Math.floor(id / TEMPLATES) % GROUPS);
      }
      for (let group = 0; group < GROUPS; group++) {
        const variants = lookup.get(key(transform(location, group, true))) || [];
        for (const li of variants) {
          const loc = locations[li], hab = shiftHab(location.hab, -loc.dx, -loc.dy);
          const local = mod(time - phase(hab, group), DAY), bucket = li * 288 + Math.floor(local / 300);
          for (let j = offsets[bucket]; j < offsets[bucket + 1]; j++) {
            candidates++;
            const r = records[members[j]];
            if (mod(local - r.start, DAY) >= r.duration) continue;
            const id = idFor(hab, group, r.slot), e = overrides.get(id);
            if (e && time >= e.start && time < e.end) continue;
            count++; includeOrigin(id);
            if (result.length < limit) result.push(materialize(r, hab, group, time));
          }
        }
      }
      const extras = overrideIndex.get(location.hab + ':' + key(location));
      if (extras) for (const id of extras) {
        const e = overrides.get(id);
        if (time >= e.start && time < e.end) {
          count++; includeOrigin(id); if (result.length < limit) result.push(resident(id, time));
        }
      }
      return {count, people: result, candidates,
        mixing: {homeHabitats: homeHabitats.size, templateGroups: templateGroups.size}};
    }
    function itinerary(id, day = 0) {
      const {hab, group, slot} = decode(id);
      if (!Number.isInteger(day)) throw Error('Invalid day');
      const p = phase(hab, group), first = records[plans[slot][0]].start;
      let t = day * DAY + first + p;
      return plans[slot].map(i => {
        const r = records[i], s = {start: t, end: t + r.duration, activity: r.activity,
          location: place(r.location, hab, group), destination: destination(slot, r.target, hab, group)};
        t = s.end; return s;
      });
    }
    // Enumerate scheduled entries, rather than sampling occupancy and potentially
    // missing a short trip. Returned arrays are caller-owned transient work.
    function visits(location, start, end) {
      validateLocation(location);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 86400) throw Error('Invalid visit interval');
      const result = [], seen = new Set();
      for (let group = 0; group < GROUPS; group++) {
        for (const li of lookup.get(key(transform(location, group, true))) || []) {
          const loc = locations[li], hab = shiftHab(location.hab, -loc.dx, -loc.dy), p = phase(hab, group);
          for (let b = Math.floor((start - p) / 300); b <= Math.floor((end - p) / 300); b++) {
            const bucket = li * 288 + mod(b, 288);
            for (let j = offsets[bucket]; j < offsets[bucket + 1]; j++) {
              const r = records[members[j]], day = Math.ceil((start - p - r.start) / DAY);
              const entry = day * DAY + p + r.start;
              if (entry < start || entry >= end) continue;
              const id = idFor(hab, group, r.slot), k = id + ':' + entry;
              if (!seen.has(k)) { seen.add(k); result.push({id, entry, destination: destination(r.slot, r.target, hab, group)}); }
            }
          }
        }
      }
      return result.sort((a, b) => a.entry - b.entry || a.id - b.id);
    }
    function remember(id, fact) {
      decode(id);
      const copy = JSON.parse(JSON.stringify(fact));
      const facts = remembered.get(id) || []; facts.push(copy); remembered.set(id, facts);
    }
    function override(id, e) {
      decode(id); validateLocation(e.location); validateLocation(e.destination);
      if (!Number.isFinite(e.start) || !Number.isFinite(e.end) || e.end <= e.start || typeof e.activity !== 'string') throw Error('Invalid override');
      const old = overrides.get(id);
      if (old) overrideIndex.get(old.location.hab + ':' + key(old.location)).delete(id);
      const copy = JSON.parse(JSON.stringify(e)); overrides.set(id, copy);
      const k = copy.location.hab + ':' + key(copy.location);
      if (!overrideIndex.has(k)) overrideIndex.set(k, new Set());
      overrideIndex.get(k).add(id);
    }
    return {count: 50000000, resident, query, itinerary, visits, remember, override,
      facts: id => { decode(id); return JSON.parse(JSON.stringify(remembered.get(id) || [])); },
      stats: () => ({residents: 50000000, habitats: 250, residentsPerHab: 200000, decks: 10,
        templatePeople: TEMPLATES, groupsPerHab: GROUPS, templateSegments: records.length,
        templateLocations: locations.length, bucketReferences: members.length,
        indexBytes: offsets.byteLength + members.byteLength,
        rememberedPeople: remembered.size, overrides: overrides.size,
        buildMs: builtMs}),
      // Template locations are exposed as copies for diagnostics and conservation checks.
      locations: () => [...new Map(locations.map(p => {
        const {dx, dy, ...base} = p; return [key(base), base];
      })).values()],
      config: {diameterM: 500, lengthM: 5000, deckSpacingM: 5, grid: [WIDTH, HEIGHT],
        walkSpeedMps: 1.3, trolleyStopSpacingM: 500, trolleyHopSeconds: 62,
        trolleyHeadwaySeconds: 120, rotoRideSeconds: 120, radialRideSeconds: 60,
        zeroGLinkSeconds: 180, zeroGHeadwaySeconds: 300}};
  }
  const api = {createNation};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HabitatNation = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

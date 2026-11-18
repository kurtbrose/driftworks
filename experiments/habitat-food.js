(function (root) {
  'use strict';
  const DAY = 86400, SLOT = 600;
  const mod = (n, d) => ((n % d) + d) % d;
  const store = () => ({items: [], head: 0, quantity: 0});
  function put(s, parts) { for (const p of parts) { s.items.push({...p}); s.quantity += p.count; } }
  function take(s, amount) {
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > s.quantity) throw Error('Invalid resource reservation');
    const out = []; s.quantity -= amount;
    while (amount) {
      const p = s.items[s.head], count = Math.min(amount, p.count);
      out.push({...p, count}); p.first += count; p.count -= count; amount -= count;
      if (!p.count) s.head++;
    }
    if (s.head > 256) { s.items = s.items.slice(s.head); s.head = 0; }
    return out;
  }
  class Events {
    constructor() { this.items = []; this.serial = 0; }
    add(time, type, data) {
      const e = {time, type, data, serial: this.serial++}, a = this.items;
      let i = a.length; a.push(e);
      while (i) { const p = (i - 1) >> 1; if (!this.before(e, a[p])) break; a[i] = a[p]; i = p; } a[i] = e;
    }
    before(a, b) { return a.time < b.time || a.time === b.time && a.serial < b.serial; }
    pop() {
      const a = this.items, first = a[0], last = a.pop();
      if (a.length) { let i = 0; while (i * 2 + 1 < a.length) { let c = i * 2 + 1; if (c + 1 < a.length && this.before(a[c + 1], a[c])) c++; if (!this.before(a[c], last)) break; a[i] = a[c]; i = c; } a[i] = last; }
      return first;
    }
    get time() { return this.items[0]?.time ?? Infinity; }
  }
  function createFoodLoop(nation, options = {}) {
    if (nation.stats().overrides) throw Error('Food experiment requires an unmodified population baseline');
    const habs = Array.isArray(options.habs) ? [...options.habs] : options.habs ?? [0, 1, 2, 3, 4];
    if (!Array.isArray(habs) || !habs.length || new Set(habs).size !== habs.length || habs.some(h => !Number.isInteger(h) || h < 0 || h >= 250)) throw Error('Invalid food habitats');
    const capacity = options.linkCapacity ?? 40000, cookCapacity = options.cookCapacity ?? 5000, farmCapacity = options.farmCapacity ?? 40000;
    const start = options.start ?? -DAY, retention = options.retentionDays ?? 1;
    if (!Number.isSafeInteger(capacity) || capacity < 1 || !Number.isSafeInteger(cookCapacity) || cookCapacity < 1 || !Number.isSafeInteger(farmCapacity) || farmCapacity < 1 || !Number.isFinite(start) || start % SLOT || !Number.isInteger(retention) || retention < 1 || retention > 7) throw Error('Invalid food configuration');
    const MAX_PIPELINE = 100000, MAX_LOTS = 256, LEAD = 3600;
    const graph = nation.network(), demand = nation.activityCounts('socializing');
    const nodes = new Map(habs.map(h => [h, {raw: store(), prepared: store(), busy: false, openLots: 0, pipeline: 0}]));
    const adjacency = Array.from({length: 250}, () => []);
    for (const e of graph.links) { adjacency[e.from].push(e.to); adjacency[e.to].push(e.from); }
    adjacency.forEach(a => a.sort((x, y) => x - y));
    const paths = new Map();
    function route(from, to) {
      const k = from + ':' + to; if (paths.has(k)) return paths.get(k);
      const queue = [from], previous = new Map([[from, null]]);
      for (const h of queue) { if (h === to) break; for (const next of adjacency[h]) if (!previous.has(next)) { previous.set(next, h); queue.push(next); } }
      if (!previous.has(to)) throw Error('Unreachable food destination');
      const result = []; for (let h = to; h !== from; h = previous.get(h)) result.push(h);
      result.reverse(); const path = [from, ...result]; paths.set(k, path); return path;
    }
    const events = new Events(), links = new Map(), lots = new Map(), services = new Map(), observations = [], farmUsed = new Map();
    const pauses = [], closures = [];
    const stage = {freightQueue: 0, freightTransit: 0, raw: 0, cooking: 0, prepared: 0, localTransit: 0, restaurant: 0};
    const totals = {produced: 0, consumed: 0, waste: 0, requested: 0, unserved: 0, blockedProduction: 0, shipments: 0, cookTasks: 0, serviceBatches: 0};
    let now = start, nextTick = start, nextPortion = 0, nextLot = 0, lotList = [], checkpoint = start, processed = 0;
    const farmFor = hab => Math.floor(hab / 25) * 25 + Math.floor(hab % 25 / 5) * 5;
    const serviceKey = (hab, window) => hab + ':' + window;
    function mark(parts, event) { for (const p of parts) lots.get(p.lot).events.push({...event, first: p.first, count: p.count}); }
    function finish(parts, type, time) {
      for (const p of parts) {
        const lot = lots.get(p.lot), node = nodes.get(lot.hab);
        lot.remaining -= p.count; node.pipeline -= p.count;
        if (!lot.remaining) { node.openLots--; lot.finishedAt = time; }
      }
      totals[type === 'waste' ? 'waste' : 'consumed'] += parts.reduce((n, p) => n + p.count, 0);
      if (type === 'waste') mark(parts, {type, time});
    }
    function expire(s, name, time, neededAt = time) {
      while (s.quantity && lots.get(s.items[s.head].lot).created + DAY <= neededAt) {
        const q = s.items[s.head].count, parts = take(s, q); stage[name] -= q; finish(parts, 'waste', time);
      }
    }
    function cook(hab, time) {
      const n = nodes.get(hab); expire(n.raw, 'raw', time);
      if (n.busy || !n.raw.quantity) return;
      const parts = take(n.raw, Math.min(n.raw.quantity, cookCapacity)), count = parts.reduce((s, p) => s + p.count, 0);
      n.busy = true; stage.raw -= count; stage.cooking += count; totals.cookTasks++;
      mark(parts, {type: 'cooking', start: time, end: time + 300, hab, workerSlots: 1, task: totals.cookTasks});
      events.add(time + 300, 'cooked', {hab, parts, count});
    }
    function arriveRaw(parts, hab, time) {
      const count = parts.reduce((s, p) => s + p.count, 0);
      stage.freightTransit -= count; stage.raw += count; put(nodes.get(hab).raw, parts);
      mark(parts, {type: 'warehouse', time, hab}); cook(hab, time);
    }
    function enqueue(data, time) {
      const from = data.path[data.index], to = data.path[data.index + 1], k = from + ':' + to;
      if (!links.has(k)) links.set(k, {from, to, queue: [], head: 0, scheduled: false, lastDeparture: -Infinity});
      const link = links.get(k); link.queue.push(data); stage.freightQueue += data.count;
      mark([data], {type: 'queued', time, from, to});
      if (!link.scheduled) { link.scheduled = true; events.add(Math.max(Math.ceil(time / SLOT) * SLOT, link.lastDeparture + SLOT), 'depart', {key: k}); }
    }
    function depart(k, time) {
      const link = links.get(k); link.scheduled = false; link.lastDeparture = time;
      let free = closures.some(c => c.from === link.from && c.to === link.to && time >= c.start && time < c.end) ? 0 : capacity;
      while (link.head < link.queue.length) {
        const p = link.queue[link.head], lot = lots.get(p.lot);
        if (lot.created + DAY <= time) { stage.freightQueue -= p.count; finish([p], 'waste', time); link.head++; continue; }
        if (!free) break;
        const count = Math.min(free, p.count), sent = {...p, count};
        p.first += count; p.count -= count; free -= count; stage.freightQueue -= count; stage.freightTransit += count;
        mark([sent], {type: 'freight', start: time, end: time + 180, from: link.from, to: link.to});
        events.add(time + 180, 'linkArrival', sent); if (!p.count) link.head++;
      }
      if (link.head > 256) { link.queue = link.queue.slice(link.head); link.head = 0; }
      if (link.head < link.queue.length) { link.scheduled = true; events.add(time + SLOT, 'depart', {key: k}); }
    }
    function produce(hab, time) {
      const target = time + LEAD, requested = demand[hab][mod(Math.floor(target / SLOT), 144)], n = nodes.get(hab), farm = farmFor(hab);
      if (!requested) return;
      const paused = pauses.some(p => p.hab === farm && time >= p.start && time < p.end);
      const used = farmUsed.get(farm) || 0;
      const count = paused || n.openLots >= MAX_LOTS ? 0 : Math.min(requested, MAX_PIPELINE - n.pipeline, farmCapacity - used);
      totals.blockedProduction += requested - count; if (!count) return;
      farmUsed.set(farm, used + count);
      const lot = {id: nextLot++, first: nextPortion, count, remaining: count, farm, hab, created: time,
        events: [{type: 'harvest', time, farm, first: nextPortion, count}]};
      lots.set(lot.id, lot); lotList.push(lot); nextPortion += count; totals.produced += count; n.pipeline += count; n.openLots++; totals.shipments++;
      const parts = [{lot: lot.id, first: lot.first, count}], path = route(farm, hab);
      stage.freightTransit += count; mark(parts, {type: 'farm-access', start: time, end: time + 300, farm, hab});
      events.add(time + 300, 'pickup', {...parts[0], path, index: 0, hab});
    }
    function distribute(hab, window) {
      const n = nodes.get(hab), requested = demand[hab][mod(Math.floor(window / SLOT), 144)];
      expire(n.prepared, 'prepared', window, window + SLOT); cook(hab, window);
      if (!requested) return;
      const parts = take(n.prepared, Math.min(requested, n.prepared.quantity)), served = parts.reduce((s, p) => s + p.count, 0);
      let rank = 0;
      const ranges = parts.map(p => { const r = {...p, rankFirst: rank}; rank += p.count; return r; });
      const service = {hab, window, time: window + SLOT, requested, served, ranges, arrived: false, completed: false};
      services.set(serviceKey(hab, window), service); totals.requested += requested; totals.serviceBatches++;
      stage.prepared -= served; stage.localTransit += served;
      for (const p of ranges) mark([p], {type: 'restaurant-delivery', start: window, end: window + 120, hab, window, rankFirst: p.rankFirst});
      events.add(window + 120, 'restaurantArrival', serviceKey(hab, window));
      events.add(window + SLOT, 'serve', serviceKey(hab, window));
    }
    function handle(e) {
      const d = e.data, time = e.time; processed++;
      if (e.type === 'depart') depart(d.key, time);
      else if (e.type === 'pickup') {
        if (d.path.length === 1) arriveRaw([d], d.hab, time);
        else { stage.freightTransit -= d.count; enqueue(d, time); }
      } else if (e.type === 'linkArrival') {
        stage.freightTransit -= d.count;
        if (d.index + 2 < d.path.length) enqueue({...d, index: d.index + 1}, time);
        else { stage.freightTransit += d.count; mark([d], {type: 'warehouse-access', start: time, end: time + 300, hab: d.hab}); events.add(time + 300, 'rawArrival', d); }
      } else if (e.type === 'rawArrival') arriveRaw([d], d.hab, time);
      else if (e.type === 'cooked') {
        const n = nodes.get(d.hab); stage.cooking -= d.count; stage.prepared += d.count; n.busy = false; put(n.prepared, d.parts);
        mark(d.parts, {type: 'prepared', time, hab: d.hab}); cook(d.hab, time);
      } else if (e.type === 'restaurantArrival') {
        const s = services.get(d); s.arrived = true; stage.localTransit -= s.served; stage.restaurant += s.served;
        for (const p of s.ranges) mark([p], {type: 'restaurant-stock', time, hab: s.hab, window: s.window, rankFirst: p.rankFirst});
      } else if (e.type === 'serve') {
        const s = services.get(d); if (!s.arrived) throw Error('Serving undelivered food');
        s.completed = true; stage.restaurant -= s.served; totals.unserved += s.requested - s.served;
        for (const p of s.ranges) mark([p], {type: 'eaten', time, hab: s.hab, window: s.window, rankFirst: p.rankFirst});
        finish(s.ranges, 'consumed', time);
      }
    }
    function prune(time) {
      checkpoint = time - retention * DAY;
      for (const [k, s] of services) if (s.time < checkpoint) services.delete(k);
      lotList = lotList.filter(l => { if (!l.remaining && l.finishedAt < checkpoint) { lots.delete(l.id); return false; } return true; });
      for (let i = pauses.length - 1; i >= 0; i--) if (pauses[i].end < time) pauses.splice(i, 1);
      for (let i = closures.length - 1; i >= 0; i--) if (closures[i].end < time) closures.splice(i, 1);
    }
    function advance(time) {
      if (!Number.isFinite(time) || time < now) throw Error('Food clock must be monotonic');
      while (Math.min(events.time, nextTick) <= time) {
        if (events.time <= nextTick) handle(events.pop());
        else {
          const t = nextTick; nextTick += SLOT; farmUsed.clear();
          for (const hab of habs) { produce(hab, t); distribute(hab, t); }
          if (mod(t, DAY) === 0) prune(t);
        }
      }
      now = time; return snapshot();
    }
    function snapshot() {
      const inSystem = Object.values(stage).reduce((n, q) => n + q, 0), balance = totals.produced - totals.consumed - totals.waste - inSystem;
      if (balance || Object.values(stage).some(q => q < 0)) throw Error('Food conservation failure: ' + balance);
      return {time: now, checkpoint, habs: [...habs], totals: {...totals}, inventory: {...stage}, balance,
        lots: lots.size, provenanceRecords: lotList.reduce((n, l) => n + l.events.length, 0), serviceBatches: services.size,
        pendingEvents: events.items.length, activeLinkQueues: [...links.values()].filter(l => l.head < l.queue.length).length,
        retainedMealObjects: 0, processedEvents: processed, observedPortions: observations.length};
    }
    function customer(hab, window, rank) {
      const members = nation.activityEvents(hab, 'socializing', window, window + SLOT), member = members[rank];
      if (!member) throw Error('Serving rank has no customer');
      const time = window + SLOT, person = nation.resident(member.id, time);
      if (person.activity !== 'socializing' || JSON.stringify(person.location) !== JSON.stringify(member.location)) throw Error('Customer not present at service');
      return {id: member.id, time, location: {...member.location}, rank};
    }
    function portion(id, time = now) {
      if (!Number.isSafeInteger(id) || id < 0 || !Number.isFinite(time) || time > now || time < checkpoint) throw Error('Invalid portion/time or forgotten history');
      let low = 0, high = lotList.length - 1, lot;
      while (low <= high) { const m = (low + high) >> 1, l = lotList[m]; if (id < l.first) high = m - 1; else if (id >= l.first + l.count) low = m + 1; else { lot = l; break; } }
      if (!lot || time < lot.created) throw Error('Portion not retained or not yet produced');
      const history = lot.events.filter(e => id >= e.first && id < e.first + e.count && (e.start ?? e.time) <= time).map(e => ({...e}));
      const last = history.at(-1); let person = null;
      if (last && last.window !== undefined) person = customer(last.hab, last.window, last.rankFirst + id - last.first);
      return {id, lot: lot.id, farm: lot.farm, created: lot.created, asOf: time, state: last?.type || 'harvest', history, customer: person};
    }
    function meal(id, day) {
      if (!Number.isInteger(day)) throw Error('Invalid meal day');
      let intent;
      for (const d of [day - 1, day]) {
        const social = nation.itinerary(id, d).find(s => s.activity === 'socializing'), middle = (social.start + social.end) / 2;
        if (middle >= day * DAY && middle < (day + 1) * DAY) intent = {middle, location: social.location};
      }
      if (!intent) throw Error('Missing daily meal intent');
      const window = Math.floor(intent.middle / SLOT) * SLOT, service = services.get(serviceKey(intent.location.hab, window));
      if (!nodes.has(intent.location.hab)) return {id, status: 'outside pilot', location: intent.location, time: window + SLOT};
      if (!service) {
        if (window + SLOT < checkpoint) throw Error('Meal history was compacted');
        return {id, status: 'not scheduled yet', location: intent.location, time: window + SLOT};
      }
      const members = nation.activityEvents(intent.location.hab, 'socializing', window, window + SLOT), rank = members.findIndex(p => p.id === id);
      if (rank < 0 || members.length !== service.requested) throw Error('Aggregate and individual meal demand disagree');
      const range = service.ranges.find(p => rank >= p.rankFirst && rank < p.rankFirst + p.count);
      return {id, status: range ? service.completed ? 'eaten' : service.arrived ? 'reserved at restaurant' : 'delivery in transit' : service.completed ? 'unserved' : 'no stock reserved',
        portion: range ? range.first + rank - range.rankFirst : null, time: service.time, location: {...intent.location}, rank};
    }
    function interval(entry) {
      if (!Number.isFinite(entry.start) || !Number.isFinite(entry.end) || entry.end <= entry.start || entry.start < now) throw Error('Invalid future disruption');
    }
    function audit() {
      const actual = {freightQueue: 0, freightTransit: 0, raw: 0, cooking: 0, prepared: 0, localTransit: 0, restaurant: 0};
      const pipelines = new Map(), cooking = new Map(), departures = new Map(), harvests = new Map();
      let remaining = 0;
      for (const n of nodes.values()) {
        for (const field of ['raw', 'prepared']) {
          const s = n[field], sum = s.items.slice(s.head).reduce((q, p) => q + p.count, 0);
          if (sum !== s.quantity) throw Error('Store reservation mismatch'); actual[field] += sum;
        }
      }
      for (const link of links.values()) actual.freightQueue += link.queue.slice(link.head).reduce((q, p) => q + p.count, 0);
      for (const e of events.items) {
        if (['pickup', 'linkArrival', 'rawArrival'].includes(e.type)) actual.freightTransit += e.data.count;
        if (e.type === 'cooked') actual.cooking += e.data.parts.reduce((q, p) => q + p.count, 0);
      }
      for (const s of services.values()) if (!s.completed) actual[s.arrived ? 'restaurant' : 'localTransit'] += s.ranges.reduce((q, p) => q + p.count, 0);
      for (const l of lotList) {
        if (l.remaining < 0) throw Error('Negative food lot'); remaining += l.remaining;
        if (l.remaining) { const p = pipelines.get(l.hab) || {count: 0, quantity: 0}; p.count++; p.quantity += l.remaining; pipelines.set(l.hab, p); }
        const harvestKey = l.farm + ':' + l.created;
        harvests.set(harvestKey, (harvests.get(harvestKey) || 0) + l.count);
        for (const e of l.events) {
          if (e.type === 'freight') { const k = e.from + ':' + e.to + ':' + e.start; departures.set(k, (departures.get(k) || 0) + e.count); }
          if (e.type === 'cooking') {
            const task = cooking.get(e.task) || {hab: e.hab, start: e.start, end: e.end, count: 0};
            task.count += e.count; cooking.set(e.task, task);
          }
        }
      }
      for (const k of Object.keys(actual)) if (actual[k] !== stage[k]) throw Error('Resource ledger mismatch: ' + k);
      if (remaining !== Object.values(actual).reduce((n, q) => n + q, 0)) throw Error('Provenance and food quantities disagree');
      for (const [hab, n] of nodes) {
        const live = pipelines.get(hab) || {count: 0, quantity: 0};
        if (live.count !== n.openLots || live.quantity !== n.pipeline) throw Error('Pipeline reservation mismatch');
        const cooks = events.items.filter(e => e.type === 'cooked' && e.data.hab === hab).length;
        if (cooks !== Number(n.busy)) throw Error('Kitchen worker slot double-booked');
      }
      if ([...departures.values()].some(q => q > capacity)) throw Error('Freight departure overbooked');
      if ([...harvests.values()].some(q => q > farmCapacity)) throw Error('Farm output capacity exceeded');
      const tasks = [...cooking.values()].sort((a, b) => a.hab - b.hab || a.start - b.start);
      for (let i = 0; i < tasks.length; i++) {
        if (tasks[i].count > cookCapacity) throw Error('Cooking batch capacity exceeded');
        if (i && tasks[i].hab === tasks[i - 1].hab && tasks[i].start < tasks[i - 1].end) throw Error('Kitchen worker slot overlap');
      }
      return {...snapshot(), audited: true};
    }
    return {advance, snapshot, audit, meal, portion,
      pauseFarm: (hab, start, end) => { interval({start, end}); if (!Number.isInteger(hab) || hab < 0 || hab >= 250 || hab % 5 !== 0) throw Error('Invalid farm'); pauses.push({hab, start, end}); },
      closeLink: (from, to, start, end) => { interval({start, end}); if (!adjacency[from]?.includes(to)) throw Error('Invalid cargo link'); closures.push({from, to, start, end}); },
      remember: (id, time = now) => { const fact = portion(id, time); observations.push(JSON.parse(JSON.stringify(fact))); return fact; },
      observations: () => JSON.parse(JSON.stringify(observations)),
      sampleServices: (limit = 10) => {
        if (!Number.isInteger(limit) || limit < 0) throw Error('Invalid sample limit');
        if (!limit) return [];
        return [...services.values()].filter(s => s.completed && s.served).slice(-limit).map(s => ({hab: s.hab, window: s.window, time: s.time, requested: s.requested, served: s.served, firstPortion: s.ranges[0].first, lastPortion: s.ranges.at(-1).first + s.ranges.at(-1).count - 1}));
      },
      checkpointBytes: () => new TextEncoder().encode(JSON.stringify({now, nextTick, checkpoint, nextPortion, nextLot, totals, stage,
        lots: lotList, services: [...services.values()], nodes: [...nodes], links: [...links], events: events.items, eventSerial: events.serial, pauses, closures, observations})).length,
      config: {habs: [...habs], slotSeconds: SLOT, leadSeconds: LEAD, linkCapacity: capacity, cookCapacity, farmCapacity, historyDays: retention, maxPipelinePerHab: MAX_PIPELINE, maxLiveLotsPerHab: MAX_LOTS}};
  }
  const api = {createFoodLoop};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HabitatFood = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

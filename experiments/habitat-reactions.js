(function (root) {
  'use strict';
  const DAY = 86400, BIN = 120, WALK = Math.ceil(500 / 1.3);
  const key = p => JSON.stringify([p.hab, p.kind, p.deck ?? -1, p.stop ?? -1, p.sector ?? -1, p.to ?? -1, p.direction ?? -1]);
  function choice(id, seed) {
    let n = Math.imul(id ^ seed, 0x45d9f3b); n ^= n >>> 16;
    return (n >>> 0) % 100;
  }
  function createReactions(nation) {
    let event = null, watermark = -Infinity, serial = 0;
    const totals = {events: 0, affected: 0, waited: 0, walked: 0, cancelled: 0};
    // No resident IDs, replacement plans or per-resident outcomes survive a call.
    function entrants(e) {
      const first = new Map();
      for (const v of nation.visits(e.location, e.start, e.scanEnd)) if (!first.has(v.id)) first.set(v.id, v);
      return [...first.values()];
    }
    function response(v, e) {
      const localOptional = ['shop', 'social'].includes(v.destination.kind) && Math.floor(v.id / 200000) === e.location.hab;
      const n = choice(v.id, e.seed);
      return v.entry >= e.end ? 'wait' : localOptional && n < 20 ? 'cancel' : n < 55 ? 'walk' : 'wait';
    }
    function batches(e) {
      const bins = Array.from({length: e.flows.length}, () => []);
      for (const v of entrants(e)) {
        const b = Math.floor((v.entry - e.start) / BIN);
        if (b < bins.length) bins[b].push(v);
      }
      return bins;
    }
    function baselinePlan(v) {
      let p = nation.itinerary(v.id, Math.floor(v.entry / DAY));
      if (p[0].start > v.entry) p = nation.itinerary(v.id, Math.floor(v.entry / DAY) - 1);
      return p;
    }
    function revised(v, mode, departure, e) {
      const original = baselinePlan(v), index = original.findIndex(s => s.start === v.entry && key(s.location) === key(e.location));
      if (index < 0) throw Error('Missing encounter in itinerary');
      const result = original.slice(0, index).map(s => ({...s}));
      let t = v.entry;
      const append = (location, duration, activity, destination) => {
        if (duration > 0) { result.push({start: t, end: t + duration, location: {...location}, activity, destination: {...destination}}); t += duration; }
      };
      const platform = {hab: e.location.hab, kind: 'trolley-platform', stop: e.location.stop};
      if (mode === 'cancel') {
        const home = original.at(-1).location;
        if (home.hab !== platform.hab) throw Error('Cancellation must return within home habitat');
        let stop = platform.stop;
        const sign = Math.sign(home.stop - stop);
        for (; stop !== home.stop; stop += sign) append({hab: home.hab, kind: 'pedestrian', stop, to: stop + sign}, WALK, 'walking home; outing cancelled', home);
        if (home.deck) {
          const lift = {hab: home.hab, kind: 'deck-lift', deck: home.deck, stop: home.stop};
          append(lift, ((-t % 60) + 60) % 60, 'waiting', home);
          append(lift, 15 + home.deck * 5, 'descending to deck', home);
        }
        append({...home, kind: 'walk'}, 180, 'walking home; outing cancelled', home);
        append(home, original.at(-1).end - t, 'at home; remaining outings cancelled', home);
      } else {
        if (mode === 'wait') append(platform, departure - t, 'waiting for disruption recovery', v.destination);
        append(mode === 'walk' ? {...e.location, kind: 'pedestrian'} : e.location,
          mode === 'walk' ? WALK : original[index].end - original[index].start,
          mode === 'walk' ? 'walking around closed trolley section' : 'riding recovered trolley', v.destination);
        for (const leg of original.slice(index + 1)) {
          if (['working', 'shopping', 'socializing', 'at home / sleeping'].includes(leg.activity)) {
            // Absorb lateness by shortening stationary activity. A missed optional
            // activity has zero duration; continue physically to the next place.
            append(leg.location, Math.max(0, leg.end - t), leg.activity, leg.destination);
          } else if (leg.activity === 'waiting') {
            const headway = leg.location.kind === 'hub' ? 300 : ['trolley-platform', 'roto-platform'].includes(leg.location.kind) ? 120 : 60;
            append(leg.location, ((-t % headway) + headway) % headway, leg.activity, leg.destination);
          } else if (key(leg.location) === key(e.location) && t < e.start + e.flows.length * BIN) {
            // A second encounter must not sneak back through the closed link.
            // Returning travelers use the footpath while recovery is in progress;
            // only the first encounter participates in the shared recovery queue.
            append({...e.location, kind: 'pedestrian'}, WALK, 'walking around recovering trolley section', leg.destination);
          } else append(leg.location, leg.end - leg.start, leg.activity, leg.destination);
        }
      }
      if (t > original.at(-1).end) throw Error('Recovery exceeds daily slack; unsupported event');
      return result;
    }
    function outcomes(e, fn) {
      const bins = batches(e);
      for (let b = 0; b < e.flows.length; b++) {
        const f = e.flows[b]; if (!f.active) continue;
        let rank = f.firstRank;
        for (const v of bins[b]) {
          const mode = response(v, e);
          let departure = v.entry;
          if (mode === 'wait') {
            const service = e.departures.find(d => rank >= d.first && rank < d.end);
            if (!service) throw Error('Unserved queue rank');
            departure = service.time; rank++;
          }
          fn(v, mode, departure);
        }
      }
    }
    function close(options) {
      const {location, start, end, capacity = 1200, seed = 1729} = options;
      if (event) throw Error('Settle the current disruption before adding another');
      if (nation.stats().overrides) throw Error('Disruption experiment requires an unmodified baseline');
      if (!location || location.kind !== 'trolley' || !Number.isInteger(location.hab) || location.hab < 0 || location.hab >= 250 || !Number.isInteger(location.stop) || !Number.isInteger(location.to) || location.stop < 0 || location.stop > 10 || location.to < 0 || location.to > 10 || Math.abs(location.to - location.stop) !== 1) throw Error('Choose one directed trolley section');
      if (!Number.isFinite(start) || !Number.isFinite(end) || start % BIN || end % BIN || end <= start || end - start > 7200 || start < watermark || !Number.isInteger(capacity) || capacity < 1 || !Number.isInteger(seed)) throw Error('Invalid closure');
      const e = {id: serial + 1, location: {...location}, start, end, capacity, seed,
        scanEnd: end + 14400, flows: [], departures: [], affected: 0, waited: 0, walked: 0, cancelled: 0, settledBy: start};
      const arrivals = entrants(e), bins = new Map();
      for (const v of arrivals) {
        const b = Math.floor((v.entry - start) / BIN);
        if (!bins.has(b)) bins.set(b, []); bins.get(b).push(v);
      }
      let admitted = 0, boarded = 0;
      for (let t = start, b = 0; t < e.scanEnd; t += BIN, b++) {
        const active = t < end || admitted > boarded;
        if (!active) break;
        const f = {start: t, firstRank: admitted, wait: 0, walk: 0, cancel: 0, active: true};
        for (const v of bins.get(b) || []) f[response(v, e)]++;
        admitted += f.wait;
        if (t + BIN >= end && admitted > boarded) {
          const next = Math.min(admitted, boarded + capacity);
          e.departures.push({time: t + BIN, first: boarded, end: next}); boarded = next;
        }
        f.queue = admitted - boarded;
        e.flows.push(f); e.waited += f.wait; e.walked += f.walk; e.cancelled += f.cancel;
      }
      if (admitted !== boarded) throw Error('Capacity too low to clear queue within four hours');
      e.affected = e.waited + e.walked + e.cancelled;
      // Admission ranks and counts are shared records. Validate recovery and retain
      // only its latest endpoint; discard all generated individual plans.
      outcomes(e, (v, mode, departure) => {
        const original = baselinePlan(v), changed = revised(v, mode, departure, e);
        const baselineHome = original.at(-1), changedHome = changed.at(-1);
        if (key(baselineHome.location) !== key(changedHome.location)) throw Error('Recovery home mismatch');
        e.settledBy = Math.max(e.settledBy, baselineHome.start, changedHome.start);
      });
      event = e; serial++; totals.events++; totals.affected += e.affected;
      totals.waited += e.waited; totals.walked += e.walked; totals.cancelled += e.cancelled;
      return summary();
    }
    function changedAt(time) {
      const result = new Map();
      if (!event || time < event.start || time >= event.settledBy) return result;
      outcomes(event, (v, mode, departure) => {
        if (time < v.entry) return;
        const plan = revised(v, mode, departure, event);
        const leg = plan.find(s => time >= s.start && time < s.end);
        if (!leg) return;
        // Keep cancellation distinct until next departure; ordinary delays can
        // rejoin the baseline as soon as they reach the same stationary activity.
        const base = nation.resident(v.id, time);
        if (mode !== 'cancel' && leg.activity === base.activity && key(leg.location) === key(base.location)) return;
        result.set(v.id, {id: v.id, activity: leg.activity, location: {...leg.location}, destination: {...leg.destination}, progress: (time - leg.start) / (leg.end - leg.start), remaining: leg.end - time});
      });
      return result;
    }
    function encounter(id, e) {
      let found = null;
      for (let day = Math.floor(e.start / DAY) - 1; day <= Math.floor(e.scanEnd / DAY); day++) {
        for (const s of nation.itinerary(id, day)) if (s.start >= e.start && s.start < e.scanEnd && key(s.location) === key(e.location) && (!found || s.start < found.entry)) found = {id, entry: s.start, destination: s.destination};
      }
      return found;
    }
    function individualPlan(id) {
      if (!event) return null;
      const v = encounter(id, event);
      if (!v) return null;
      const f = event.flows[Math.floor((v.entry - event.start) / BIN)];
      if (!f) return null;
      const mode = response(v, event);
      let departure = v.entry;
      if (mode === 'wait') {
        let rank = f.firstRank;
        for (const other of nation.visits(event.location, f.start, f.start + BIN)) {
          if (other.entry > v.entry || other.entry === v.entry && other.id >= id) break;
          if (response(other, event) === 'wait' && encounter(other.id, event).entry === other.entry) rank++;
        }
        const service = event.departures.find(d => rank >= d.first && rank < d.end);
        if (!service) throw Error('Unserved individual rank');
        departure = service.time;
      }
      return revised(v, mode, departure, event);
    }
    function validateTime(time) {
      if (!Number.isFinite(time) || time < watermark) throw Error('Time precedes retained checkpoint');
    }
    function resident(id, time) {
      validateTime(time);
      const baseline = nation.resident(id, time);
      if (!event || time < event.start || time >= event.settledBy) return baseline;
      const plan = individualPlan(id);
      if (!plan) return baseline;
      const leg = plan.find(s => time >= s.start && time < s.end);
      if (!leg) return baseline;
      if (leg.activity === baseline.activity && key(leg.location) === key(baseline.location)) return baseline;
      return {id, activity: leg.activity, location: {...leg.location}, destination: {...leg.destination}, progress: (time - leg.start) / (leg.end - leg.start), remaining: leg.end - time};
    }
    function query(location, time, options = {}) {
      validateTime(time);
      const limit = options.limit ?? Infinity;
      if (!(limit === Infinity || Number.isInteger(limit) && limit >= 0)) throw Error('Invalid limit');
      if (!event || time < event.start || time >= event.settledBy) return nation.query(location, time, options);
      const changes = changedAt(time), baseline = nation.query(location, time);
      const people = baseline.people.filter(p => !changes.has(p.id));
      for (const p of changes.values()) if (key(p.location) === key(location)) people.push(p);
      return {count: people.length, people: people.slice(0, limit), candidates: baseline.candidates + changes.size,
        mixing: {homeHabitats: new Set(people.map(p => Math.floor(p.id / 200000))).size,
          templateGroups: new Set(people.map(p => Math.floor(p.id / 10000) % 20)).size}};
    }
    function advance(time) {
      if (!Number.isFinite(time) || time < watermark) throw Error('Advance must be monotonic');
      watermark = time;
      if (event && time >= event.settledBy) event = null;
      return summary();
    }
    function summary() {
      const text = JSON.stringify({event, totals, serial, watermark: Number.isFinite(watermark) ? watermark : null});
      return {active: event ? JSON.parse(JSON.stringify(event)) : null, totals: {...totals},
        retainedBytes: new TextEncoder().encode(text).length, retainedIndividualOutcomes: 0};
    }
    return {close, query, resident, advance, summary,
      // Useful for inspection/tests; generated on demand, never retained.
      inspect: () => { const result = []; if (event) outcomes(event, (v, mode, departure) => result.push({...v, mode, departure})); return result; },
      itinerary: (id, day = 0) => {
        const baseline = nation.itinerary(id, day);
        if (!event) return baseline;
        const found = individualPlan(id);
        return found && found[0].start === baseline[0].start ? found : baseline;
      }};
  }
  const api = {createReactions};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HabitatReactions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

# Shared reactions and bounded retained state

Open `http://localhost:8000/studies/habitat-nation.html` and choose **Close this
hab's section 5 → 6 for 2 hours**. The experiment advances to mid-closure and
follows an affected traveler. **Jump to recovery & compact** advances past all
temporary consequences and discards the event. The clock cannot seek behind
that checkpoint; explicit remembered observations remain.

The standalone layer is `experiments/habitat-reactions.js`, using the baseline
`experiments/habitat-nation.js`. It does not change the production flight runtime.
The viewer is a 2D planning interface, not a flight rendering acceptance test.
The viewer now uses [mixed network mode](habitat-network.md); browser checks cover
closure/recovery there too. The focused reference and month benchmark below
continue to use `createNation()`'s original baseline for comparable measurements.

## Reactions and recovery

One directed trolley section closes for up to two hours. Travelers already on the
section finish; new entries encounter the disruption at the upstream stop.
Deterministic ID/seed choices yield three responses:

- Walk the blocked 500 m at 1.3 m/s, taking 385 seconds.
- Wait for reopening and a place on a capacity-limited recovery service.
- Cancel optional local shopping/social outings, walk toward the home stop,
  take a deck lift and walk home. Cancellation requires being in the home habitat.

These are illustrative hash-based preferences, not calibrated utility decisions.
The recovery service has 1,200 places per 120-second departure by default; it is
a bottleneck model, not a complete vehicle simulation. Baseline vehicle timings
remain abstract and the pedestrian bypass has unlimited capacity.

Arrivals enter 120-second bins, ordered within a bin by scheduled entry time and
then ID. Departure batches admit no more than capacity. New arrivals after
reopening join while the backlog exists. Capacity too low to clear within four
hours of reopening is rejected. Each resident queues on their first encounter;
a repeat encounter during recovery uses the pedestrian bypass rather than
silently reentering the closed link or creating a second admission.

After walking/waiting, remaining journey segments replay at their new times,
including recalculated service waits. Lateness shortens stationary activities;
expired activities have zero duration, but travel remains explicit. Returning home
absorbs the final timing difference. A plan unable to recover before the next
daily departure is rejected, rather than snapped to tomorrow's location.

Employers, friends, stocks and tomorrow's choices do not react to missed work or
outings. There are no lasting job/relationship changes in this experiment.

## State versus computation

The event retains its location/times/capacity/seed, arrival counts, cumulative
queue ranks, departure rank ranges and a recovery endpoint. **No resident ID
lists, per-person choices or revised plans survive an engine call.**

`nation.visits(location, start, end)` enumerates exact baseline entries through
the inverse index. Caller-owned transient lists supply candidates. Followed-person
lookup regenerates the relevant admission-bin ranking. A location query currently
reconstructs all affected outcomes, removes displaced baseline occupants and adds
their revised locations.

Small retained state therefore does not mean small transient work. Construction
processes tens of thousands of people and allocates temporary plans. A spatial
query can reconstruct tens of thousands of outcomes even when displaying only a
few. This implementation favors a clear state experiment over a fast reactive
reverse index; a bounded cache or second inverse flow index remains future work.

Once everyone has settled, `advance(time)` discards the event and keeps only
cumulative counters, a serial and a time watermark. Personal/spatial reads before
the watermark fail because history was discarded. Observations are separate
copied JSON facts: they preserve what was seen, not a replayable past world.
Their size grows with observation count and is not bounded by compaction.

`retainedBytes` is UTF-8 JSON size of shared event/counter state. It excludes the
baseline population, object overhead, observed facts, query results and temporary
arrays. It is not process RSS or peak allocation. The month benchmark also samples
post-GC JS heap to detect accidental retention.

## API and limits

`HabitatReactions.createReactions(nation)` exposes:

- `close({location, start, end, capacity, seed})`: compile one directed adjacent
  trolley-section closure. Times align to 120-second boundaries. Rejects overlapping
  events and baselines with individual overrides.
- `resident(id, time)` / `query(location, time, {limit})`: corrected states and
  exact counts. Limits bound returned people, not reconstruction work. Bypasses
  use `{hab, kind: 'pedestrian', stop, to}`.
- `itinerary(id, day)`: revised affected plan or baseline plan.
- `advance(time)`: monotonic checkpoint; compacts a settled event.
- `summary()`: copied shared state, cumulative counts and serialized size.
- `inspect()`: transient affected IDs/encounters/responses for inspection and tests.

Only one disruption is active nationally at a time. Multiple competing closures
and feedback between queues are not implemented. Bounded retention here follows
from a bounded horizon, recovery slack, explicit rejection of unsupported overload,
and forgetting settled history. This does not prove arbitrary cascading or
permanent individual changes will remain compact.

## Verification

```text
node tests/habitat-nation.cjs
node tests/habitat-reactions.cjs
node --expose-gc tools/benchmark-habitat-reactions.cjs
```

The focused reaction check covers exact half-open entry enumeration, unique
affected IDs, queue conservation, contiguous admission ranks, capacity, closed-link
exclusion, all three responses, sampled continuous itineraries and home recovery,
agreement between personal/spatial queries, observation survival, compaction and
failed-overload atomicity.

A reference 08:00–10:00 closure in habitat 0 affects 49,773 residents: 35,414 wait,
11,662 walk and 2,697 cancel. It retains 89 arrival bins and 30 departure ranges:
9,780 serialized bytes, falling to 129 bytes after recovery. Initial local Node
construction took about 3.8 seconds; the slowest sampled reactive spatial query
took about 370 ms. These timings are experimental, not a production frame budget.

The month benchmark schedules one two-hour closure per day for 30 days, varies
habitat and seed, then compacts each recovered event. It reports active/compacted
serialized size, affected journeys and optional post-GC heap samples. This is a
sequence of settled disturbances, not 30 days of interacting economic agents.
The final local run passed with 1,519,704 affected journey outcomes: 1,039,648
waited, 386,057 walked and 93,999 cancelled. Peak shared serialized state was
10,040 bytes while active and 139 bytes after compaction. Post-GC JS heap after
warmup ranged from 51,164,744 to 51,275,920 bytes (111,176 bytes of variation).
The run took approximately 130 seconds. These heap measurements include the
baseline population and benchmark scaffolding; they are not serialized state.
Browser probes/captures and benchmark output live under ignored
`.scratch/habitat-nation/` and `output/habitat-nation/`.

Chrome checks cover closure, following walkers, spatial agreement, observations,
compaction and desktop/mobile layouts. Captures were visually inspected. The next
experiments should improve reactive spatial lookup, introduce interacting queues
and overlapping disturbances, and test a small class of lasting consequences.

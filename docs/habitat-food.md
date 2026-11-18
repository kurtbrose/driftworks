# Conserved food flows and queryable meal provenance

Open `http://localhost:8000/studies/habitat-food.html`. The lab links from the
population viewer. Choose a serving batch, scrub a portion's retained history,
then use **Find meal** to resolve the same resident/portion pair in reverse.
Pause a farm, close two freight links, or run 30 disrupted days. Scope can be
five habs or all 250; **Reset flow model** explicitly resets the food experiment.

This is a standalone 2D planning lab, not a production flight visual. It uses
the existing mixed-network population model without modifying flight, the local
hab-city adapter, or passenger disruption behavior.

## Research translated into a small local kernel

`experiments/habitat-food.js` uses ordinary JavaScript without runtime packages:

- Typed quantities and a reserved kitchen worker slot follow timed coloured
  Petri-net semantics: starting a recipe removes available ingredients and takes
  the slot; completing it produces prepared food and releases the slot. See the
  [Aarhus CPN guide](https://cs.au.dk/cpnets/papers/old-overview/the-practitioners-guide-to-coloured-petri-nets).
- Bulk quantities replace individual token objects. Discrete departures and recipe
  completions remain events, matching the motivation of hybrid/fluid Petri nets.
  This implementation uses integer portions, not a continuous differential-equation
  solver. See [Silva and Recalde](https://webdiis.unizar.es/GISED/sites/default/files/publications/ADHS03_publicado.pdf).
- FIFO capacity-limited links retain ordered batches and ordinal ranges, related
  to cumulative-flow queue representations. [Network calculus](https://leboudec.github.io/netcal/)
  provides established capacity/backlog reasoning; this is not a general network
  calculus solver or a formal verification of all possible city behavior.

The identity/provenance reconstruction is our integration layer, not a feature
automatically supplied by those formalisms. There is no full Petri-net state-space
enumeration, general recipe editor or claim of universal bounded complexity.

## Physical ledger and tasks

Food is measured in integer portion equivalents. Farm production is an explicit
external source; crop inputs, energy and molecular mass are not modeled. A raw
portion becomes one prepared portion, with its ordinal preserved. The invariant is:

```text
produced = freight queues + freight in transit + raw stock + cooking
         + prepared stock + local delivery + restaurant stock
         + consumed + waste
```

Fifty farm hubs each supply a five-hab row block. Replenishment forecasts the
known population's restaurant demand one hour ahead. Output is capped at 40,000
portions per farm per ten-minute slot. A pause suppresses production; it does not
create fictional inventory or accumulate a permanent task per missed meal.

Shipments follow shortest-hop paths on the same 750-link hub graph used by people.
Cargo has its own directional FIFO queue, with 40,000 portion-equivalents per
ten-minute departure and three-minute link travel. Source and destination handling
take five minutes, abstracting rotation/radial access and local handling. Freight
and passengers do not yet compete for shared vehicle capacity.

Each destination has a raw warehouse, a central kitchen and prepared stock. Cooking
takes five minutes, reserves one worker slot and processes at most 5,000 portions
per batch. Worker slots are facility capacity, not assigned individual resident
employees. Last-mile distribution takes two minutes and serves virtual restaurant
inventories defined by customer commitments. Individual delivery vehicles, multi-stop
routes and separate restaurant kitchens are not simulated.

Overlapping cargo closures can accumulate queues across successive links. There is
no arbitrary rerouting: freight waits on its assigned path. Per destination,
100,000 outstanding portions and 256 live production lots bound pipeline admission.
Excess planned production is blocked at the source. One-day shelf life discards
old stock/queued food; stock unable to remain fresh through its planned serving is
discarded before reservation. Long blockages therefore cause shortages, backpressure
and waste instead of unbounded shipment records.

## One customer commitment, two query directions

`nation.activityCounts('socializing')` creates ten-minute demand histograms using
shared template/profile/phase counts. It sums to 50 million commitments per day
without enumerating the 50 million IDs. The pilot covers restaurants in five habs:
one million requests per day. This models one restaurant meal per resident per
day, not three meals or complete household nutrition.

`nation.activityEvents(hab, 'socializing', start, end)` expands only the requested
window, returning the exact midpoint commitments sorted by time and ID. A meal
is served at the end of the ten-minute window containing that midpoint. Since
the social visit lasts an hour, the resident is still physically in that venue.
Person lookup checks that fact when a customer rank is resolved.

Restaurant stock is allocated at window start, delivered two minutes later, and
consumed at window end. A service batch stores requested/served counts and FIFO
portion ranges with customer-rank offsets. If food is insufficient, only the first
eligible ranks receive stock; other requests are unserved. No food is assigned
from a shipment that has not arrived, and no portion is consumed twice.

`portion(id)` resolves a farm lot, follows the range through transport and cooking,
and maps its serving ordinal to a real customer and venue. `meal(residentId, day)`
finds that person's commitment and resolves the same ordinal in reverse. Customer
IDs and individual meal objects are not retained in the food model. Bulk advance
never calls `activityEvents`; the focused test instruments it to verify this.

The population is currently an immutable input: shortages do not create hunger,
change visits or reroute residents. Those effects must update commitments and
food reservations together in a later experiment. The code rejects pre-existing
individual population overrides rather than promising consistency with arbitrary
external itinerary changes.

## Retention and APIs

`HabitatFood.createFoodLoop(nation, options)` exposes:

- `advance(time)`: monotonic event processing and bulk replenishment/service ticks.
- `snapshot()`: conservation residual, stage quantities, totals and retained counts.
- `audit()`: independent sums over stores, pending events, lot remainders and queue
  contents; checks pipeline reservations, farm output, freight admission capacity,
  recipe batch capacity and non-overlapping kitchen worker reservations.
- `portion(id, asOfTime)`: retained provenance, state and optional customer; reads
  cannot precede the retained checkpoint or exceed the current food clock.
- `meal(id, intentDay)`: current status/portion for that calendar day's midpoint
  commitment. A commitment in the last window may be served on the following day.
- `pauseFarm(hab, start, end)` / `closeLink(from, to, start, end)`: future disturbances.
- `remember(portionId, time)` / `observations()`: copied, explicitly retained facts.
- `sampleServices(limit)`: batch summaries for inspection, not individual meals.
- `checkpointBytes()`: UTF-8 size of a diagnostic JSON representation of food state
  and observations. It excludes the population, immutable graph/demand, and JS
  overhead; it is not a save/load implementation or peak-memory measurement.

The default history window is one day, compacted at daily boundaries. Completed
older provenance/services disappear; live lots remain until consumption or waste.
A lot is retained until its last consumption/waste leaves the window, preserving
older farm/transport ancestors needed to explain a recent serving.
Explicit observations survive compaction and the viewer labels them as remembered
snapshots. Their storage grows with observation count. A warmed, repeating food
loop still retains recent batch history; normal flows are not yet encoded as a
single analytic periodic rule plus residuals.

## Verification and measurements

```text
node tests/habitat-food.cjs
node tests/habitat-nation.cjs
node tests/habitat-network.cjs
node --expose-gc tools/benchmark-habitat-food.cjs
```

The food checks verify bulk/expanded demand agreement, no bulk customer expansion,
exact balances at irregular times, portion/customer round trips, actual venue
presence, split shipments, shortages under interacting closures, finite admission,
expiry/waste, retained observations, history compaction and invalid inputs.

Initial local Node results, informational rather than budgets:

| Measurement | Result |
| --- | --- |
| Five-hab normal day | 1 million served; roughly 6 ms including audit |
| National normal day | 50 million served; roughly 0.19 s including audit |
| National retained normal batches at daily boundary | 20,000 production lots + 20,000 service batches |
| National 30 disrupted days | roughly 7.0 s including audits and forced GC |
| Requests during those 30 days | 1.5 billion |
| Fulfilled / unserved | 1,496,803,887 / 3,196,113 |
| Ending national lots / provenance ranges | 21,424 / 328,349 |
| Ending serialized national food state | about 53.8 MB / 51.3 MiB |
| Post-warmup process heap range | about 131.1–141.9 MB |

The national stress run rotates ten farm pauses and twenty overlapping cargo
closures per day. A separate five-hab month exercises the same mechanisms.
Counters include warmup/control days unless explicitly reported as dynamic-period
differences. Heap samples include the population, a retained national model, the
pilot and benchmark scaffolding; they are not food-only memory. Event/byte counts
are independent of the number of individual meals already consumed, but scale
with active facilities, batch fragmentation, history horizon and observations.

Chrome checks cover both trace directions, historical scrubbing, remembering,
farm/cargo disruptions, 30-day compaction, national scope and desktop/mobile
layout. Captures were visually inspected. Temporary evidence lives under ignored
`.scratch/habitat-food/` and `output/habitat-food/`.

This proves a conserved, inspectable, reactive supply loop can remain compact.
It does not yet prove a full living economy with prices, adaptive consumers,
multiple interchangeable goods, shared passenger/freight contention or permanent
individual consequences.

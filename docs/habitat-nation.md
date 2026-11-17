# Habitat nation: connected population experiment

The viewer now defaults to the [mixed multi-hop network](habitat-network.md),
including remote shopping/social visits, a projected 3D backbone schematic and
a jobs-district planning comparison. The original baseline below remains available
through `createNation()`; its measurements and adjacent-only travel assumptions
do not describe the new network mode.

The viewer now includes a [shared disruption experiment](habitat-reactions.md)
with wait/walk/cancel responses, recovery capacity and explicit state compaction.
The fixed daily population described below remains its baseline.

Open [the planning interface](../studies/habitat-nation.html) through the local
server: `http://localhost:8000/studies/habitat-nation.html`. Select a habitat and
location, click an occupant, then use **Follow location** and the clock controls.
The highlighted daily itinerary follows them through activity boundaries.
**Remember this moment** adds a session-only observation without changing the
generated schedule. Reloading resets observations and the clock.

This is a 2D population and transport planning view, not a flight visual review.
It does not load or modify the production flight simulation. Both the browser
and standalone Node tests use `experiments/habitat-nation.js` without dependencies,
network services, a build step, or inclusion in the production script manifest.

## Population and geometry

There are 250 habitats, with 200,000 home residents each: 50 million logical
residents. Each habitat has ten decks spaced 5 m apart, within an approximately
50 m radial shell, a 500 m outer diameter, and a 5 km axial length. The graph has
11 axial trolley stops at 500 m spacing and eight circumferential sectors.
Deck numbering is an abstract access hierarchy in this prototype; no continuous
3D geometry or rotating-frame physics is calculated.

Twenty groups of 10,000 residents occupy each habitat. The same 10,000 templates
are reused with an invertible ID permutation, axial reflection, sector rotation,
and daily phase offsets. Offsets are multiples of 600 seconds, preserving the
60/120/300-second service cycles. No individual objects are allocated for the
50 million IDs. Every resident has exactly one generated daily activity at every
time, including negative time and midnight. Plans repeat every 24 hours.

Residents go home → work → shop → social venue → home. Work lasts eight hours,
shopping 30 minutes, socializing one hour; the rest of the day is at home/sleeping
and travel. Three shift groups are spread across the day. Fifteen percent work in
one of the four adjacent habitats; shopping, socializing and home are in their
home habitat. These are illustrative distributions, not calibrated demographics.
Buildings aggregate destinations by activity, deck, stop and sector; individual
apartments, employers, household relationships and job capacities are not modeled.

Groups are compression units, not exclusive communities. All groups use the same
physical locations, so queries combine occupants from different groups and home
habitats. A sampled social venue contains 15 groups simultaneously; a sampled
workplace contains all 20 groups and residents from five home habitats. Trolley,
roto-elevator and zero-G link queries also mix groups. The regression checks
inspect actual resident IDs to verify this co-presence. The viewer reports
`template groups` and `home habitats` over the entire result, even when only 24
people are displayed. Repeated group numbers in different habitats count as one
template-group variant in this diagnostic; they are not unique national cohorts.

This is spatial mixing, not a friendship graph. There are no persistent friends,
invitations or coordinated meetings. All shopping and social destinations remain
in the home habitat, and the same group transformation still applies to each
resident's entire template day. Independent social memberships and cross-hab
visits would require additional consistent route assignments; they should not be
inferred from the crowd-diversity counters.

## Graph and travel assumptions

The zero-G backbone is an illustrative 25 × 10 toroidal grid. Each hub connects
to four neighbors. Spatial translations preserve this topology for all templates;
this is what permits incoming commuters to be found without a population scan.
Only adjacent-hab work journeys are generated. Longer routes and arbitrary
backbone graphs require additional route indexes and are not implemented.

| Segment | Assumption |
| --- | --- |
| Last-mile walk at each end | 60–300 m at 1.3 m/s |
| Deck access | Lift, 60 s departure interval; 15 + 5 × deck seconds riding |
| Trolley | 120 s departure interval; 62 s per 500 m stop-to-stop hop |
| Rim ↔ hub radial leg | 60 s departure interval; 60 s riding |
| Rotation ↔ zero-G transfer | 120 s departure interval; 120 s riding |
| Neighboring zero-G link | 300 s departure interval; 180 s riding |

Cross-hab trips explicitly pay radial and rotation transfer costs at both ends,
plus local access, walking, trolley travel and waits. Trolley and lift waiting
segments are indexed as locations, separately from riding. Deck zero requires
no deck-lift leg. Stairs, transfer walking within hubs, and direct local walking
alternatives have not been modeled. These travel times are assumptions for
comparison, not engineering estimates of transport machinery.

Service waits round up to periodic departure slots; the model does not track
shared vehicles or reconcile a trolley's position across its entire service
route. There is no capacity limit, queuing spillback, missed connection, congestion
or route optimization. Counts on a transport edge are people concurrently on
that abstract link, not people boarding a particular vehicle.

The first local run gave median home-to-work costs of **11.5 minutes locally**
and **26.8 minutes across one hub link**; respective p95 values were 17.2 and
32.45 minutes. These summarize the 10,000 templates, including scheduled waits.
They demonstrate the current assumptions, not validated real-world commute times.

## Query contract and exceptions

`createNation()` exposes:

- `resident(id, seconds)`: exact generated activity, graph location, destination,
  fractional progress and remaining time. IDs range from 0 through 49,999,999.
- `query(location, seconds, {limit})`: exact occupant count, candidate count, and
  up to `limit` occupants (all by default). A zero limit counts without creating
  resident results. Limits do not stop counting; enumeration still costs O(K).
  `mixing` reports distinct home habitats and template-group variants across all
  matching occupants, including active overrides.
- `itinerary(id, day)`: ordered baseline plan, covering one full 24-hour cycle
  starting at that day's departure anchor; it may end on the following calendar
  day. It does not incorporate overrides.
- `visits(location, start, end)`: transient list of exact scheduled entries in a
  half-open interval of at most one day, sorted by entry time then ID. Uses the
  inverse buckets and deduplicates overlap; it does not apply individual overrides.
- `remember(id, JSONFact)` / `facts(id)`: copied observations, session-only.
- `override(id, record)`: one absolute half-open interval per resident, supplying
  activity, location and destination. Suppresses the baseline and inserts the
  replacement into a separate spatial index. Expiry restores the baseline;
  it does not generate a physically continuous return journey. This is an API
  experiment, not a disruption or persistent history system.
- `stats()`, `locations()` and `config`: diagnostic summaries and assumptions.

Locations contain `hab` and `kind`, plus fields appropriate to their type:
`deck`, `stop`, `sector`, `to` (trolley endpoint), or `direction` (zero-G link).
`home`, `work`, `shop`, `social` and `walk` use deck/stop/sector. `deck-lift`
uses deck/stop; `trolley-platform` uses stop; `trolley` uses stop/to.
`hub`, `radial`, `radial-platform`, `roto` and `roto-platform` need no extra fields.
Directions 0–3 are +x, +y, -x, -y on the backbone. Queries identify exact graph
locations, not arbitrary 3D volumes. Unknown location keys return no occupants.

The reverse index stores template segments in five-minute overlap buckets, using
packed CSR offsets and segment IDs. Querying reverses each group's spatial
transformation, recovers possible home habitats from relative location offsets,
checks indexed time candidates, then materializes matching identities. Remote
workplaces, return trips and zero-G links use the same index. It never walks the
50-million-person population. Count accuracy here means equality with generated
schedules, not agreement with a real society.

## Verification and measured limits

Run `node tests/habitat-nation.cjs`. The focused standalone check samples every
one of the 5,000 population groups, checks 11,890 activity boundaries for 120
residents, exercises cross-hab travel and midnight, and compares an indexed
workplace query with an independent scan of one million residents across its
home and neighboring habitats. It checks observation copying, override
relocation/replacement/expiry, count-only queries and invalid inputs.

Initial local Node measurements (informational, not thresholds):

| Measurement | Result |
| --- | --- |
| Template construction | ~0.48 s |
| Template segments | 474,886 |
| Relative template locations | 4,907 |
| Packed reverse index | 18,956,580 bytes / 18.1 MiB |
| Immediate heap increase | ~49 MB |
| Immediate ArrayBuffer increase | ~24.6 MB, including temporary construction buffers |
| 10,000 mixed location queries | ~101 occupants returned per query |
| Query median / p99 | ~0.087 / 0.30 ms |
| Busiest hourly sample of habitat 0's roto link | 419 occupants, ~0.29 ms |

The heap figure excludes ArrayBuffers; index size alone is not total memory.
Process deltas include GC noise and temporary construction allocations. Template
records remain JavaScript objects, leaving further packing opportunities.
Measurements are local Node runs, not production browser performance guarantees.

Headless Chrome interaction checks passed for resident selection/following,
remembering observations, changing habitats, play/pause, day rollover and narrow
layout. Desktop and mobile screenshots were visually inspected. Temporary
captures live under `output/habitat-nation/`; the browser probe is under
`.scratch/habitat-nation/`. Neither is part of the deployment or commit.

The separate reaction experiment tests a single shared bottleneck and temporary
consequences. Multiple interacting disruptions and complete vehicle capacity
remain future work. The baseline establishes a connected, queryable population;
it does not implement an evolving national economy, politics, independent minds,
households or long-term personal histories.

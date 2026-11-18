# Mixed transit network and builder planning scenarios

The [food-flow experiment](habitat-food.md) now uses this same graph and resident
commitments for conserved freight/production and bidirectional meal provenance.

The default [habitat nation viewer](../studies/habitat-nation.html) now uses
`HabitatNation.createNation({mode: 'network'})`. The original four-link,
adjacent-work-only model remains available through `createNation()` or
`createNation({mode: 'baseline'})` for comparison and the original disruption
benchmark. The network mode is not part of the production flight scene.

## Connected transport, not cohort-specific networks

Network mode has 250 physical hub nodes and 750 undirected links, six per hub.
Four links follow the original periodic 25 × 10 coordinate graph; two shortcuts
translate by (+5,+2) and (-5,-2). A shared breadth-first route table chooses
minimum-hop paths between any relative hub offsets. Links currently have the
same three-minute ride cost and five-minute departure cycle, so all onward
connections are explicit waits and rides at intermediate hubs.

`network()` returns copied node coordinates, links and direction vectors. Nodes
are embedded on ten irregular-radius rings stacked in 3D. The viewer projects
these coordinates into a clickable, orbitable schematic, highlights neighbors,
and traces the selected resident's entire daily zero-G route. The numbered grid
provides keyboard-accessible selection of the same hubs. The positions illustrate
connectivity; equal link travel times are not calculated from physical lengths.
This is a 2D planning canvas showing a 3D graph, not a 3D flight visual review.

Every compression group uses the same physical nodes and edges. Deck lifts feed
the shared trolley level; inter-hab trips take the trolley to central access,
travel rim → hub → zero-G, transfer through as many hubs as necessary, then take
the destination rotation transfer, radial lift, trolley and deck lift. Through
passengers remain at zero-G hubs instead of entering a hab at every transfer.
The inverse spatial index includes intermediate hubs and links, not only final
destinations. There is no group identifier on a physical transport edge.

## Independent purposes and wider travel

In the distributed network scenario:

- 40% of templates work outside the home habitat, including adjacent, two-hop
  and shortcut destinations.
- 25% socialize outside the home habitat, selected independently of job reach.
- 20% shop in their work habitat. Some of the remainder visit adjacent habitats;
  others shop locally.

Destination addresses and selection rules are deterministic. Work, shops and
social venues can be in different habs, so the return journey need not simply
reverse the morning commute. Sector rotation and axial reflection still vary
local addresses across groups; shared locations combine all occupants.
These are illustrative daily schedules, not measured demographics. Every logical
resident is modeled as a worker making one shopping and one social visit per day.
There are no children/retirees, friendships, invitations or weekly schedules yet.

## A builder decision that changes itineraries

Use **Compare a jobs district in the selected hab** to build a counterfactual
planning scenario. In the selected hub's five-hab row block, 20,000 residents per
home habitat are assigned work in the district: 100,000 selected workers total.
Those templates also shop near work. National job and visit totals are conserved;
this relocates assignments, rather than creating new employment or money.

For a district in Hab 2, assigned workers rise from 200,000 to 287,240, and daily
shopping visits also rise from 200,000 to 287,240. Some selected workers were
already assigned there; the net increase is therefore smaller than 100,000.
Other places lose the corresponding demand. The actual selected residents have
new destinations, complete door-to-door routes, intermediate transfers and exact
spatial-query membership. The economic counters are derived from those same
assignment rules, not independent decorative demand numbers.

Six assignment profiles represent the unchanged population and five relative
origin positions. Only the affected 1,000 template residents receive extra plan
variants; unchanged plans are shared across profiles. Source-habitat profile
filtering applies in both person lookup and inverse queries, avoiding phantom
occupants from inactive variants. This does not allocate 100,000 persistent
individual exceptions.

The UI rebuilds shared templates when comparing scenarios. IDs, selected person,
clock and copied observations survive. Observation records include their source
scenario. A comparison is blocked while a disruption is active; settled disruption
history/counters reset when switching scenarios. This is a planning comparison,
not an opening-date event in a continuous economic simulation. Prices, vacancies,
business inventory, wage competition, housing responses and endogenous demand
remain future work.

## APIs and verification

- `createNation({mode: 'network', jobsDistrictHab: 2})` builds the district scenario.
- `network()` returns `{nodes, links, steps}`. Direction IDs 4 and 5 are shortcuts;
  0–3 retain the original directions.
- `economy()` returns per-hab assigned workers, shopping/social visits per day,
  and the district marker. It describes assignment demand, not live occupancy.
- `observations()` returns copied `{id, facts}` records for scenario comparisons.
- Existing `resident`, `itinerary`, `query` and `visits` contracts remain intact.

Run `node tests/habitat-network.cjs`. It checks graph connectivity and degree,
all 5,000 compression groups, 9,690 sampled segment boundaries, exact zero-G link
endpoints, multi-hop transfers, full transport-stack use and remote social visits.
Sampled snapshots include a social venue with seven home habitats, a trolley and
hub with fourteen, and a shortcut with nine. Counts vary with location and time;
these are examples, not guarantees that every snapshot mixes every origin.

The district checks conserve national jobs and visits, verify changed worker and
shop itineraries from five home origins, check their spatial membership, and
compare one workplace query with an independent 2.5-million-resident scan (one
complete compression group in every habitat). A far-away resident's itinerary
must remain identical between scenarios.

Initial local Node measurements: distributed construction about 0.65 s, district
construction about 1.0 s; packed reverse indexes about 32.4 MiB and 40.2 MiB
respectively. Sampled distributed queries had a median near 0.14 ms and p99 near
2.3 ms. Index size excludes template objects, plan arrays and temporary construction
memory. The earlier smaller baseline measurements do not describe this mode.

Chrome checks cover orbiting, six highlighted neighbors, worker/customer route
changes, exact spatial membership, observation preservation, returning to the
distributed scenario, ordinary clock/follow controls, and closure/recovery on the
mixed network. Desktop/mobile captures were visually inspected and remain under
ignored `output/habitat-nation/`. The original month benchmark still measures the
baseline scenario; it has not established a month of overlapping disruptions or
an evolving economy on the mixed network.


## Walkable local adapter

The separate [hab-city architecture experiment](hab-city.md#social-driven-local-movement)
now consumes this network model for a bounded cast of real resident identities.
Their daily intents drive continuous obstacle-routed local walking. The adapter
maps the larger graph to a handful of court entrances; it is not an exact 3D
projection of national counts, addresses or shared vehicles. The planning viewer
and production flight runtime retain their existing ownership.

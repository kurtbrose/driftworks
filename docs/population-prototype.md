# Compressed population query prototype

The subsequent [connected habitat nation](habitat-nation.md) uses the planned
250-habitat geometry, stationary activities, transfers and an interactive viewer.
This first prototype remains a smaller standalone baseline.

Run `node tests/population-prototype.cjs` from the repository root. The standalone
CommonJS module is `tools/population-prototype.cjs`; it is not loaded into flight
or the shared test runtime. It has no dependencies or deployment changes.

The prototype represents 50 million IDs as 5,000 habitat cohorts of 10,000
template residents. Each template has four nonoverlapping daily journeys:
home to work, work to shop, shop to social venue, and social venue to home.
Resident IDs use an invertible affine permutation of template slots. Cohorts
rotate node assignments and offset schedule times without allocating residents.

`query(cohort, node, seconds)` returns travelers on outgoing abstract links from
that node, including destination and normalized trip progress. This is a link
occupancy query, not a point-in-3D or station-arrivals query. Departure buckets
contain every journey overlapping each five-minute interval; exact time filtering
follows the lookup. `resident(id, seconds)` independently evaluates that person's
template and returns the active journey, or null when stationary. Schedules repeat
every 86,400 seconds, including at negative times.

`override(id, record)` replaces a person's journey during an absolute half-open
time interval. Its spatial index adds the person at the replacement location;
the baseline query suppresses their original journey. One interval per resident
is supported, and replacing it removes its previous spatial entry. This is a
minimal deviation overlay, not an observation/history database. Expired entries
are retained until replaced; lifecycle cleanup remains future work.

The standalone check compares indexed results against complete 10,000-resident
scans of one cohort at eight times, including midnight and bucket boundaries.
It also checks override relocation, replacement, expiry, invalid IDs, and measures
30,000 queries distributed across all 5,000 cohorts. Timings are informational,
not performance thresholds. The heap delta is a noisy process measurement, not
serialized size or peak memory.

Initial local Node measurement: approximately 19 ms construction, 11 MB heap
increase, 0.0006 ms median and 0.0041 ms p99 query time. Queries returned about
4.2 travelers on average. These sparse results do not establish crowded-station
performance; returning K residents necessarily costs at least proportional to K.

This establishes that the logical population count need not dominate local query
cost when cohorts preserve an invertible spatial/time structure. It does not
establish general 50-million-agent society simulation performance. The layouts
are identical up to rotation, schedules repeat daily, and individuals within a
cohort share one time offset. Journeys use abstract direct links, with no metric
geometry, inter-hab travel, capacity constraints, route choice, queues, household
coordination, stationary activity records, rendering or disruption propagation.
The unused destination-cohort offset field reserves no working cross-hab behavior.

Next useful measurements are dense transfer-node queries, connected habitat
routes with continuous boundary crossings, and a shared transport closure without
expanding it into millions of individual exceptions. Those must preserve equality
between resident lookup and spatial queries before richer behavior is added.

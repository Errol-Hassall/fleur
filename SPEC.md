# Fleur — Gardening Journal & Care Companion

**Spec v0.4 — app idea brief for the `/new-app` scaffold run.**
This document is the *what*. The house architecture spec (tech stack, layering,
testing, CI/CD, Docker) lives in the command and is not repeated here.

## One-liner

A single-user, self-hosted web app for beginner gardeners: log your plants with
photos over time, get told what to water and feed today, check a plant suits your
hardiness zone before you buy it, and know when to replant your favourite annuals.

**Primary user:** a first-time or casual gardener who keeps forgetting to water
things and buys plants that don't survive their winter. **Secondary user:** the same
person a year later — advanced features (full care history, manual overrides, free
notes) are there but never get in the way of the beginner path.

## Guiding principles

1. **Tell me what to do, not just record what I did.** The dashboard is the front
   door: "water these 3 plants today", "tomatoes are back in season".
2. **Plain language.** No jargon without a one-line explanation ("hardiness zone =
   how cold your winters get").
3. **Works without keys, offline-safe.** Everything in phase 1 works fully offline
   from the seeded catalog. Live lookups and AI are optional add-ons: they hide
   themselves when unconfigured or unreachable, but any integration can be configured
   with an API key and/or a custom base URL (including a paid endpoint) via env
   config when needed. Keys are never committed.
4. **One database, one backup story.** Photos live as BLOBs inside the SQLite file;
   "back up my garden" = tar the data directory.

## Phase 1 — core scope (this scaffold run)

### 1. Garden setup (one-time)

First launch: a short setup card — **country**, garden name, location label (free
text, e.g. "Back yard, Adelaide"), and hardiness zone. Country drives three things:
which zone scale is shown, the hemisphere used for planting windows, and which
reference sources are tried first for live lookups.

Zone entry is always a plain-language pick from a short list of bands for that
country; every band maps to a **minimum winter temperature in °C**, which is the
canonical value stored for both garden and plants. Bands are a data-driven table
keyed by country, so adding a region later is new data, not new code.

- v1 ships Australia only: frost-free (> 0°C, no regular frost), light frost
  (−5 to 0°C), moderate frost (−10 to −5°C), heavy frost / snow country (< −10°C)
- Later regions slot in the same way (e.g. USA: USDA zones 1a–13b with ZIP autofill
  via Rootfast; UK: RHS H1–H7; elsewhere: generic temperature bands)

Zone fit is decided by comparing temperatures, so one code path works worldwide.
Editable later in settings.

### 2. Plant catalog (seeded reference data)

A curated catalog of ~40 beginner staples (DoD floor: ≥ 30) is seeded idempotently
at startup and extended only by new migrations. Seeding is idempotent by stable slug
(upsert-on-conflict-do-nothing) so re-runs and new migrations are safe. The catalog
is **curated reference data** — never written at runtime. Runtime lookups are stored
separately in an enrichment cache (see "On-demand enrichment") and merged at read
time, with catalog values winning ties.

Each entry stores the full plant detail we care about (all of it shown in the UI,
not just the fields used for scheduling):

- Identity: common name, scientific name, category (veg / herb / flower / shrub /
  tree / succulent), one-paragraph description, reference image(s) (URL +
  license/attribution).
- Hardiness/zone: hardiness min/max winter temperature °C (+ display zone label where
  useful), indoor/outdoor suitability.
- Timing/lifecycle: cycle/lifespan (annual / biennial / perennial), typical
  planting window **for both hemispheres** (month ranges — Australia's seasons are
  reversed), flowering season, harvest season.
- Care: sun/light, watering cadence (days) + numeric watering benchmark (e.g.
  "5–7 days"), fertilising cadence (weeks) + plain-language note, pruning months +
  pruning count/guidance, maintenance level, care level, growth rate, drought
  tolerant, salt tolerant, soil, dimensions.
- Safety (prominent): **poisonous to humans** (yes/no/unknown) and **poisonous to
  pets/animals** (yes/no/unknown) — shown clearly as a warning badge wherever the
  plant appears; never buried.
- Other traits: edible fruit, edible leaf, medicinal, attracts (e.g. birds/bees),
  propagation methods.
- Relationships/problems: good/bad companions (stored as `catalog_plants` id
  references, with a display-name fallback for manual/uncatalogued entries), common
  pests/diseases with plain-language fixes.

The seed catalog is skewed to Australian beginner staples (the primary target) but
stays globally useful; entries without an open-source record are fully hand-curated.

Care cadences and companions are **not available from any open database** — that is
the part we curate. Perenual (free key, cached) may inform values during curation,
and at runtime it fills gaps via the enrichment cache (not by mutating the catalog).
Taxonomy/names come from GBIF/ALA and photos from licensed sources. The catalog
remains the source of truth, so the app works fully offline.

### 3. Logging a plant

- From the catalog (searchable picker with a zone-fit badge: "Good fit / Borderline
  / Tough in your zone") or manual entry for unknown plants.
- Optional live lookup: if the plant isn't in the local catalog, run the country's
  lookup chain (AU v1: ALA autocomplete → taxon profile → occurrences, falling back
  to GBIF; US later: Rootfast → GBIF) to pull scientific name and "recorded in your
  region" evidence, then (when `PERENUAL_API_KEY` is configured; optional
  `PERENUAL_BASE_URL` for a paid/premium endpoint) enrich with Perenual detail
  (watering benchmark, sun, hardiness, pruning, growth/maintenance, toxicity to
  humans/pets, edibility, pests, images, etc.) to prefill the form. Best-effort
  only; silently skipped when offline or uncached. The user confirms before saving;
  saved values become local catalog data (no runtime dependency).
- Water/fertilising cadences prefill from the reference entry and can be overridden
  per logged plant.
- Fields: name, reference link (nullable), planted date, spot/bed label,
  **indoor or outdoor** (prefilled from catalog when known; can be changed), 
  is_favourite, notes. Optional: a photo of the seed packet or plant tag
  (instructions/region-specific info) — stored with the plant and shown alongside
  its details. Indoor/outdoor matters: indoor plants skip the outdoor frost-zone
  check and are labelled as indoor.
- Zone check (non-blocking, at log time): compare the garden's min winter temp
  against the plant's tolerance range, based on whether the plant is marked indoor or
  outdoor. Outcomes:
  - **Good fit**: outdoor plant whose min tolerance <= garden min winter temp (and
    within max, if set).
  - **Borderline / Tough**: garden is colder than the plant's rated min → warning
    ("Rated down to −2°C; your garden sees about −8°C in winter — this one may not
    survive it"). User can proceed.
  - **Unknown fit**: outdoor plant with hardiness min/max missing/unknown (common) →
    "Unknown fit — check the plant label" (no false "good").
  - **Indoor / no frost check**: plants marked **indoor** are not checked against
    outdoor winter temps (show "Indoor plant" instead of a zone-fit badge). Manual
    entries with no tolerance data fall to "Unknown fit" (unless marked indoor).

### 4. Photos over time

- Add photos on the plant page (multi-upload, optional caption).
- **Progress photos:** a timeline grid, sorted by `taken_at` (upload date in v1 — no
  backdating), tracks growth over time. If older photos are uploaded later they sort
  by upload time, not the day the photo was taken.
- **Seed packet / plant tag photo (optional):** a reference photo of the packet or
  tag (the region-specific instructions). Stored once per plant (replaceable) and
  shown prominently on the plant page alongside the plant profile/details (including
  the catalog/API-fetched data), so the tag instructions sit next to the care info.
  Not buried in the progress timeline.
- Stored as BLOBs in SQLite (`content_type` + bytes), per the one-database rule.
  No photo size/quota limit is enforced (self-hosted app — disk is the user's). The
  tradeoff is accepted: the DB grows with photos and backups take longer, but the
  one-database/one-backup story stays simple. (Optional client-side downscale may be
  added later as a convenience, never as a required limit.)

### 5. Care schedules and dashboard

- Per plant: water every N days, fertilise every M weeks ("as needed" allowed).
- "Water now" / "Fertilise now" buttons log a care event (date + optional note);
  history is viewable per plant.
- Dashboard lists due/overdue items, most overdue first. Due date = last event (or
  planted date) + cadence, derived at read time — no separate reminders table.

### 6. Replant reminders (annuals & favourites)

- Catalog carries lifespan + typical planting window (month ranges per hemisphere;
  the garden's country picks which one applies).
- Dashboard section "Time to replant": annual plants whose planting window for the
  garden's hemisphere has started or is approaching (within the next 30 days),
  favourites first. Month windows are compared as month ranges and wrap across the
  year boundary (e.g. Nov–Feb). Also suggested when a plant is marked finished/dead
  ("You grew tomatoes last spring — time to replant?").

### 7. Companion planting (data-only)

- Catalog lists good/bad companions (by catalog-plant reference; display-name
  fallback for manual entries). The plant page shows both. The garden view cross-
  checks logged plants that resolve to catalog entries and flags bad-companion pairs
  as a plain-language note on each plant page plus a small count on the dashboard
  (non-blocking, no modal). "Good" and "bad" are shown separately; if a plant is
  listed as both (data conflict), show both labels rather than guessing. No AI, no
  graph algorithm.

### 8. Catalog browser

Searchable list of catalog plants with zone-fit badges and sun/water summaries.
Doubles as the "what can I grow?" tool for beginners. Each plant's detail view shows
the full profile from §2 (care, timing, traits) with **toxicity to humans/pets shown
as a prominent warning** near the name, not hidden in a long list.

## Reference data sources (summary)

Full probed evidence (picked/rejected, endpoints, limits) is in
`docs/data-sources.md`. Summary of decisions:

- **Perenual** (free key, optional `PERENUAL_BASE_URL` for paid tier) — primary
  gardening-detail source (watering benchmark, hardiness, pruning, growth/maintenance,
  toxicity to humans/pets, edibility, pests, images, care guides). Free tier 100/day,
  IDs 1–3000; cache in SQLite, enrich/seed only, never per-page live.
- **GBIF** (no key) — global taxonomy/name normalisation + fallback.
- **ALA** (AU, no key) — AU name/profile/occurrence chain; filter to `kingdom Plantae`.
- **Rootfast** (CC0 dump) — US ZIP→zone/crosswalks later (care/zone detail too sparse).
- **Pl@ntNet** (phase 2, key + optional base URL) — photo ID/disease; verify shapes
  via a real keyed spike before building.
- **NSW BioNet / TERN / FullCAM** probed as AU alternatives — not plant-care sources.
- Rejected as required deps: Trefle (care-thin), OpenFarm (dead), USDA official API
  (404), iNaturalist (redundant/creds), ALA explore/images (broken/unneeded), WFO
  (offline only), commercial locked-down APIs. Paid/alternate endpoints are still
  supported via env config when the user chooses.

### The conclusion that drives the design

No single open source covers everything. Perenual has the richest *gardening* detail
(watering benchmark, care guides, pest/disease, hardiness) but is a free-key service
with a 100/day cap and a 1–3000 free-ID range — so it enriches and seeds, it is not
a live dependency. The AU/US/government sources are strong on taxonomy, occurrence
or forestry carbon, not on home-garden care. The seeded catalog is therefore the
single source of truth for each plant's hardiness range, cadences, companions and
planting windows — curated at scaffold time (optionally informed by Perenual lookups
during curation, results cached into the DB). External sources contribute names,
taxonomy, distribution evidence, photos and (phase 2) identification. All calls go
through one server-side fetch module with zod-validated responses; each integration
is config-driven (API key + optional base URL, so a free key or a paid/alternate
endpoint is the same code path), and adding a region later = adding source config +
zone band data, not new architecture. Photos from external sources are hot-linked
under their own licenses (mostly CC, some non-commercial — fine for personal
self-hosted use; attribution shown).

### On-demand enrichment (per plant, no bulk import)

Build a single server-side "enrich plant" action used by the add-plant flow:

1. **Cache first (SQLite).** Look up by external id / normalised scientific name. If
   a fresh-enough record exists, return it — no network.
2. **Resolve identity.** GBIF (global) / ALA (AU) confirms the scientific name +
   common names + region evidence. This gives stable keys (`gbif_key`, ALA guid).
   ALA results must be filtered to `kingdom Plantae` (autocomplete can match
   non-plants) before use.
3. **Fill gaps by field, in source order.** For each field group call the next source
   only when the value is still missing/unknown (and its key is configured). Example
   priority:
   - identity/taxonomy/region: ALA (AU) → GBIF → Rootfast
   - care/hardiness/toxicity/edibility/pests/traits/images: Perenual → (future/gap
     sources e.g. Trefle for non-care traits/images when configured) → catalog/manual
   - companions/planting windows/cadence defaults: curated catalog only (no source)
   A paid endpoint is just a `*_BASE_URL` pointing at a higher tier; same code path.
4. **Respect source limits (enforced, not assumed).** Before a paid/free-tier call,
   check a small `api_usage` counter (source, date, count). If a cache miss would
   exceed the known limit (e.g. Perenual free 100/day) or the ID is outside the
   free range (Perenual 1–3000), skip that call and return a clear state: "enrichment
   unavailable (budget exhausted / out of free range) — try tomorrow or configure a
   paid `*_BASE_URL`/key". Never burn a request that is known to fail the tier.
5. **Merge safely.** Never overwrite a user-set/catalog value with a guess. Normalise
   hardiness to min winter temp °C. Safety rule: `poisonous_to_pets/humans` stays
   `unknown` unless a source states it explicitly; if sources conflict, prefer the
   explicit "poisonous" value and flag for review (never downgrade to "safe").
6. **Store + reuse.** Upsert the merged values into the **enrichment cache** (separate
   from the curated catalog) with `fetched_at` and per-field source/provenance; return
   the record to prefill the form. The user confirms before saving. Images keep
   license/attribution.

This gives a deeper catalogue over time (one plant at a time), respects free-tier
limits, and degrades cleanly when a source is missing/gated/down. All external calls
go through one server-side fetch module (zod-validated responses, timeout, no
secrets to the client).

## Pages

- `/` dashboard — due today, overdue, replant season, recent activity
- `/plants` — logged plants grouped by status/spot (shows indoor/outdoor)
- `/plants/new` — log a plant (catalog picker / live lookup / manual)
- `/plants/[id]` — seed-packet/tag photo shown with the plant profile (next to
  catalog/API-fetched details), indoor/outdoor + zone badge, photo timeline, care
  history + actions, schedules, companions, notes
- `/catalog` — reference browser with zone-fit and indoor/outdoor filter
- `/settings` — country, garden name, location, zone

## Data model (starting sketch — final call at the plan step)

- `garden` (single row): country, name, location_label, min_winter_temp_c
  (canonical), zone_label (display text in the user's scale), us_zip (nullable,
  reserved for US region autofill; unused in v1)
- `catalog_plants` (**curated, seed/migration-only; never written at runtime**):
  fields per §2 + external refs (`usda_symbol`, `gbif_key`, `perenual_id`,
  `ala_guid`, all nullable) + stable `slug` (seed key). Concrete columns (all
  nullable unless noted): identity `common_name`, `scientific_name`, `category`,
  `description`; hardiness `min_temp_c`, `max_temp_c`, `zone_label`, `indoor` (bool);
  timing `cycle`, `planting_months_nh[]`, `planting_months_sh[]`,
  `flowering_season`, `harvest_season`;
  care `sunlight`, `water_every_days`, `watering_benchmark` (e.g. "5-7 days"),
  `fert_every_weeks`, `fert_note`, `pruning_months[]`, `pruning_count_note`,
  `maintenance`, `care_level`, `growth_rate`, `drought_tolerant` (bool),
  `salt_tolerant` (bool), `soil`, `dimensions`;
  safety `poisonous_to_humans` (bool/unknown), `poisonous_to_pets` (bool/unknown);
  traits `edible_fruit` (bool), `edible_leaf` (bool), `medicinal` (bool),
  `attracts[]`, `propagation[]`;
  relations/problems `good_companions[]`, `bad_companions[]` (catalog id refs;
  display-name fallback for manual entries), `common_problems` (text/json of
  {name, fix}); media `image_url`, `image_license`, `image_attribution`.
  (Exact normalisation — arrays vs join tables — decided at the plan step; values
  above are the required data.)
- `plant_enrichment_cache` (**runtime-written, separate from catalog**): keyed by
  external id / normalised scientific name; same plant-detail fields as needed plus
  `fetched_at` and `source_meta` (per-field provenance: which source filled which
  value). Merged with catalog at read time; catalog wins ties; never overwrites
  catalog or user-set values.
- `api_usage`: source, date, count — enforces free-tier budgets (e.g. Perenual
  100/day, 1–3000 free ID range) so a known-limited call is skipped with a clear
  message instead of burned.
- `my_plants`: name, catalog_id (nullable), planted_at, spot, `indoor` (bool,
  nullable/unknown; user-set, prefilled from catalog), is_favourite, status
  (growing | finished | dead), water_every_days, fert_every_weeks, notes, plus
  optional seed-packet/tag image (`packet_image`, `packet_image_content_type`, BLOB;
  shown with the plant's details, not in the timeline)
- `care_events`: plant_id, kind (water | fertilise | note), at, note
- `photos`: plant_id, taken_at, caption, content_type, data (BLOB) — progress
  timeline photos; no upload size/quota limit enforced (self-hosted).

## Explicitly not building (v1)

- No auth, multi-user, or telemetry (house rule).
- No weather/rain integration for watering.
- No geocoding/GPS — zone is a manual band pick (v1 AU bands); US ZIP autofill is
  a later region add-on.
- No AI features (phase 2). No purchase links, community, or native apps.
- No photo backdating, editing, or cropping.

## Decisions (all open questions resolved)

- Name: **Fleur**.
- v1 zone bands: Australia only, with the four frost bands above; design stays
  region-extensible (country-keyed band table + per-region lookup chain).
- Photo date = upload date.
- Global app, country set at first launch; metric units by default (AU-first).

## Phase 2 — later run(s)

### AI plant lookup

"Identify a plant" on the new-plant form: photo upload → species candidates with
confidence scores → prefill, user confirms before saving.

- Primary engine: **Pl@ntNet API** (open project; free account key, 500 IDs/day,
  "Powered by Pl@ntNet" attribution) — plant-specialised, 87k+ species, and results
  can be restricted to the user's regional flora for better accuracy. Config:
  `PLANTNET_API_KEY` + optional `PLANTNET_BASE_URL` (paid/alternate endpoint).
- Optional second stage: an OpenAI-compatible chat model (env `AI_BASE_URL` /
  `AI_API_KEY` / `AI_MODEL` — cloud or local Ollama, or a paid endpoint, same code
  path) turns the identified species into a plain-language care summary and fills
  gaps Pl@ntNet can't. No key → that stage is skipped, not an error.
- When a name comes back, cross-check it against GBIF/ALA (Rootfast in the US) to
  normalise and pull reference data. Low confidence → "not sure" plus manual entry.

### Pest & disease help

On the plant page: "Ask for help" → photo + optional symptom text → ranked likely
causes with plain-language treatment steps (organic-first). Pl@ntNet's disease
endpoint (EPPO codes) provides the detection layer; an LLM stage (same config as
above) writes the plain-language treatment steps. Static fallback is the catalog's
common-problems field (phase 1), so the feature stays useful without any AI.

## Definition-of-done additions (beyond the house spec)

- Seed catalog ≥ 30 species (target ~40), every field complete; seeded idempotently
  by stable slug (migration tool/strategy named at the plan step).
- E2E: zone warning fires when logging an out-of-zone plant; indoor/unknown-fit cases
  show the correct non-warning states.
- E2E: replant reminder appears for a seeded annual favourite (including a
  wrap-across-year window case).
- E2E: photo round-trip — upload a progress photo → timeline → survives restart;
  seed-packet/tag photo is stored on the plant and renders on the plant page
  alongside the plant's fetched/catalog details.
- ALA lookup chain (autocomplete → profile → occurrences) verified against the
  live API during dev; offline degradation covered by a unit test with stubbed
  fetch. Enrichment returns a clear "budget exhausted / out of free range" state
  (no request burned) when the cap is hit.

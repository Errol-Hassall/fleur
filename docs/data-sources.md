# Data sources — endpoint evaluation (Fleur)

Preserved from the spec (probed live, 2026-12-08). This is the *why these sources* reference; the product/behavior spec lives in `SPEC.md`.

Every candidate was hit with real requests before being picked. A free (no-cost) API key is acceptable; paid keys or paid endpoints can also be configured when needed (same code path).

## Picked

**Perenual** (`perenual.com/api`, free key) — primary plant-detail source. Richest gardening detail verified: `/v2/species/details/{id}` returns watering + numeric benchmark (5-7 days), sunlight, cycle, hardiness min/max, pruning months/count, propagation, growth rate, maintenance, `care_level`, drought/salt tolerance, indoor, poisonous to humans/pets, edible fruit/leaf, medicinal, attracts, pests, soil, dimensions, flowering/harvest season, description, images. Also `/species-care-guide-list`, `/pest-disease-list`, hardiness map. Free tier (pricing page): 100 req/day; species + care guides + FAQ + hardiness map for IDs 1–3000; disease 1–100. Limits: some `xWatering*` fields Supreme-only; 100/day => cache in SQLite, enrich/seed only, never per-page live. Config: `PERENUAL_API_KEY` + optional `PERENUAL_BASE_URL` (paid/premium/compatible proxy). No key = hidden/offline.

**GBIF** (`api.gbif.org`, no key) — global backbone. Verified `/v1/species/search` and `/v1/species/{key}` (taxonomy, common names, synonym counts). Worldwide coverage (USDA US-centric, ALA AU-only). Used for name normalisation and no-key fallback.

**Atlas of Living Australia** (`ala.org.au`, keyless, verified):
- `GET biocache-ws.ala.org.au/ws/autocomplete/search?q=tomato` — scored matches, common names, rank, occurrence counts, `isAustralian`. **Required filter:** `kingdom Plantae` (testing matched a virus genus).
- `GET bie.ala.org.au/ws/taxon/{guid}` — species profile.
- `GET biocache-ws.ala.org.au/ws/occurrences/search?q=lsid:{guid}` — real AU records (tomato: 1,327). AU chain: autocomplete → profile → occurrences. National authority for AU names/distributions.

**Rootfast** (GitHub `rootfast.sqlite.gz`, CC0) — US support, dormant in v1. Verified locally from 351 MB dump: 27,678 taxa, crosswalks, iNat photos (per-photo license/attribution), `plant_durations`, `hardiness_zones` 1a–13b → °F, ZIP→zone. Not primary for care/zone: only 2,004/27,678 (7%) have min-temp and common garden crops checked (tomato, sunflower, lettuce, mint) are NULL — USDA characteristics cover native/wild species, not cultivated vegetables. Kept for US ZIP→zone autofill + crosswalks later. Live API on shared daily budget (exhausted twice during testing) — best-effort; CC0 dump dependable.

**Pl@ntNet** (`identify.plantnet.org`) — phase-2 AI engine only. Anonymous requests bot-screened; response shapes unverified until free key (500 IDs/day, "Powered by Pl@ntNet" attribution). Documented: photo→species with confidence + disease endpoint. Phase 2 starts with a verification spike (real keyed request, confirm shapes/rate limits). Config: `PLANTNET_API_KEY` + optional `PLANTNET_BASE_URL`.

## Australian alternatives considered (probed) — not plant-care detail

- **NSW BioNet OData** (`data.bionet.nsw.gov.au/biosvcapp/odata/`, public, verified) — taxonomy/vernacular/establishment/conservation/growth form (often null). No watering/sun/hardiness/cadence. NSW-only. Optional NSW name/status cross-check only.
- **TERN EcoPlots** (`ecoplots.tern.org.au/api/v1.0/`, OpenAPI 79 paths, verified) — 11.2M ecological survey observations/samples. Plot-survey science, not a plant-care encyclopedia; keyed/POST patterns. ALA covers AU occurrence need more directly.
- **FullCAM Data API** (DCCEEW, OpenAPI verified) — carbon-accounting/growth params by lat/long for forestry/mallee. Not gardening/care.

## Rejected / not usable

- **Trefle** (`trefle.io`, free key) — 60 req/min, 400k+ species, but mostly taxonomy/morphology/growth traits; no watering cadence/benchmark, no fertilising, no pest/disease endpoint, no care-guide prose; growth fields largely incomplete. Breadth good, care detail thin.
- **OpenFarm** — shut down, repo archived (Apr 2025).
- **Permapeople** — free key but disallows commercial projects on free tier; permaculture-attribute oriented.
- **USDA PLANTS official API** — 404 on every path; inaccessible. Rootfast CC0 dump substitutes.
- **iNaturalist API** — 422 without credentials; redundant with ALA/GBIF/Rootfast.
- **ALA "explore your area"** — returns `[]` even with ALA's own doc params; occurrences search covers need. **ALA Images** — 403; unneeded.
- **World Flora Online** — no live API probed; Zenodo bulk JSON only (offline).
- **Commercial/locked-down APIs** (floraapi.com etc.) — rejected as required dependencies (paywalls/mandatory paid keys); supported integrations may still point at a paid/alternate endpoint via env config by user choice.

## Conclusion

No single open source covers everything. Perenual = richest gardening detail (free-key, 100/day, IDs 1–3000) so it enriches/seeds, not a live dependency. AU/US/government sources = taxonomy/occurrence/forestry, not home-garden care. The curated catalog is the source of truth for hardiness/cadences/companions/planting windows; external sources fill identity, distribution, traits, photos, (phase 2) identification on demand and are cached in SQLite. All calls go through one zod-validated, config-driven fetch module (key + optional base URL) so free/paid endpoints share one code path.

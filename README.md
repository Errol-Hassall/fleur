# Fleur

A single-user, self-hosted gardening journal for beginner gardeners. Log what you
are growing, see what needs water or food today, check whether a plant suits your
winter climate before you buy it, and get a nudge when your favourite annuals are
back in season. Everything lives in one SQLite file on your own machine.

## Screenshots

**Dashboard** — what needs water or food today (most overdue first), annuals that
are in season or coming up for replanting, and recent activity across the garden.

![Dashboard](docs/screenshots/dashboard.png)

**My plants** — every logged plant grouped by status, with zone-fit badges
(Good fit / Tough in your zone) and favourites flagged.

![My plants](docs/screenshots/plants.png)

**Plant page** — profile merged from catalog and enrichment, care buttons with the
full history, progress photos with captions, and the seed-packet photo kept beside
the profile.

![Plant page](docs/screenshots/plant-basil.png)

**Logging a plant** — pick from the curated catalog (care cadences prefilled) or
add by hand; indoor plants skip the frost check entirely.

![New plant](docs/screenshots/new-plant.png)

**Catalog** — searchable reference for 43 beginner-friendly plants, filterable by
category and indoor/outdoor.

![Catalog](docs/screenshots/catalog.png)

**Catalog detail** — full profile with timing, care, hardiness, companions and a
prominent safety panel for anything poisonous to humans or pets.

![Catalog detail](docs/screenshots/catalog-tomato.png)

**Settings** — garden details, the winter zone pick, and enrichment status.

![Settings](docs/screenshots/settings.png)

## Features

**Garden setup**

- First-launch setup card: country, garden name, location label and a
  plain-language winter zone pick.
- v1 ships the four Australian frost bands (frost-free, light, moderate, heavy).
  Bands are a data table keyed by country and map to a canonical minimum winter
  temperature in °C, so adding a region later is data, not new code.
- Editable later in Settings.

**Curated catalog**

- 43 beginner-friendly vegetables, herbs, flowers, shrubs and trees, seeded
  idempotently by stable slug at startup (never written at runtime).
- Searchable browser with category and indoor/outdoor filters, zone-fit badges,
  sun and water summaries.
- Full detail page: identity, description, timing, care, hardiness, safety,
  edible/medicinal traits, companion lists, common problems and image credits.
- Toxicity to humans and pets is shown as a prominent warning, not buried.

**Logging plants**

- Pick from the catalog (care cadences, companions and indoor/outdoor prefilled)
  or add anything by hand.
- Optional on-demand lookup for manual plants: ALA in Australia with GBIF as the
  global fallback for taxonomy, then Perenual for care detail when a key is
  configured. Results are cached in SQLite and only prefill the form.
- Non-blocking zone check at log time. Outdoor plants get Good fit, Tough in your
  zone or Unknown fit; indoor plants skip the frost check entirely.
- Optional seed-packet or plant-tag photo, kept beside the plant details rather
  than in the progress timeline.

**Photos**

- Multi-upload progress photos with optional captions, newest first.
- Photo date is the upload date; there is no backdating, editing or cropping.
- Stored as BLOBs in SQLite with no size or quota limit — the disk is yours.
  This keeps the one-database, one-backup story simple.

**Care and the dashboard**

- Per-plant watering cadence in days and feeding cadence in weeks, or "as
  needed".
- Water now / Fertilise now buttons log a dated care event with an optional note;
  each plant keeps its full care history.
- Dashboard lists everything due or overdue, most overdue first. Due dates are
  derived at read time from the last event (or planting date) plus the cadence —
  there is no reminders table.
- Recent activity feed across all plants.

**Replant reminders**

- Annuals whose hemisphere-aware planting window is in season or starts within
  the next 30 days appear under "Time to replant".
- Month windows wrap across the year boundary (for example Oct–Jan).
- Favourites sort first; finished or dead plants are flagged in the suggestion.

**Companion notes**

- Catalog entries list good and bad companions.
- Logged plants that resolve to a bad-companion pair get a plain-language note on
  each plant page and a count on the dashboard. Nothing is blocked and there are
  no modals.

**On-demand enrichment**

- One server-side action, never a live dependency on page loads.
- Cache first, fresh for 30 days; then ALA (AU) or GBIF identity, with the other
  as fallback.
- Perenual fills care, hardiness, toxicity, edibility and image gaps when
  `PERENUAL_API_KEY` is set. Every response is zod-validated, time-limited and
  filtered (ALA results are restricted to kingdom Plantae).
- `api_usage` enforces the Perenual daily cap, and Perenual free-tier IDs outside
  1–3000 are skipped with a clear message instead of burning a request.
- Catalog values win ties. Toxicity stays unknown unless a source states it, and
  an explicit "poisonous" is never downgraded to "safe".
- Without keys or network, the app degrades quietly to the built-in catalog.

## Quickstart

Requires [Bun](https://bun.sh) 1.4.4 or newer.

```sh
bun install
bun run dev        # http://localhost:3000
```

Production build:

```sh
bun run build
bun run start      # serves .output on PORT (default 3000)
```

The database defaults to `data/fleur.db`. Parent directories are created, WAL
mode is enabled, migrations run at startup and the catalog is seeded.

## Docker

```sh
docker compose up -d --build
# → http://localhost:${APP_PORT:-3000}
```

The database lives in the named volume `fleur-data` at `/data/fleur.db`. The
container starts as root only long enough to create or restore ownership of the
data directory, then drops to `PUID`/`PGID` (default 1000:1000) with `setpriv`.
A restored volume with foreign ownership is re-chowned automatically. The
compose service runs with `no-new-privileges` and `restart: unless-stopped`.

### Customising

Everything above has a working default, so `docker compose up -d --build` just
works. To change the published port or who owns the data, create a `.env` file
next to `docker-compose.yml` (compose reads it automatically):

```sh
APP_PORT=3000          # host port the app is published on
PUID=1000              # UID that owns /data — match your user's id
PGID=1000              # GID that owns /data
PERENUAL_API_KEY=      # optional: enables live care-data lookups
```

Check your IDs with `id -u` and `id -g`.

To back up, stop the container and copy the volume (the database, WAL and shared
memory files together):

```sh
docker compose stop
docker run --rm -v fleur_fleur-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/fleur-backup.tar.gz -C /data .
docker compose start
```

## Configuration

Copy `.env.example` to `.env` and adjust as needed. Compose reads it
automatically.

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_PATH` | `data/fleur.db` | SQLite file; parent directories are created. |
| `PORT` | `3000` | Listen port. |
| `HOST` | `0.0.0.0` | Bind interface (`127.0.0.1` for local-only). |
| `APP_PORT` | `3000` | Host port published by `docker-compose.yml`. |
| `PUID` / `PGID` | `1000` / `1000` | UID/GID that owns the data volume and runs the app in Docker. |
| `PERENUAL_API_KEY` | unset | Optional; enables Perenual care enrichment. |
| `PERENUAL_BASE_URL` | `https://perenual.com/api` | Point at a paid or alternate Perenual-compatible endpoint. Do not append the API version. |
| `PERENUAL_DAILY_LIMIT` | `100` | Requests per UTC day before lookups stop with a clear message. |
| `ALA_BASE_URL` | `https://biocache-ws.ala.org.au` | Point the Australian taxonomy source at a mirror. |
| `GBIF_BASE_URL` | `https://api.gbif.org` | Point the global taxonomy fallback at a mirror. |
| `FLEUR_TODAY` | unset | Test-only date seam used by Playwright; leave unset in production. |

No key is required. All zone checks, schedules, photos, replant reminders and
catalog browsing work offline.

## Security

Fleur has **no authentication and no multi-user support** by design: it is a
single-user, self-hosted app. Do not expose it directly to the public internet.
Run it on localhost, a private LAN or VPN, or behind a reverse proxy that
provides authentication. Anyone who can reach the app can read and change the
database, including your photos and notes.

API keys stay server-side and are never sent to the browser. Uploaded images are
served with `X-Content-Type-Options: nosniff`.

## Architecture

```
src/routes/ + src/components/   UI (TanStack Start, React 19, Tailwind v4)
        ↓ thin calls
src/server/api.ts               server functions; zod validation at every boundary
        ↓
src/server/repo.ts              all SQL (node:sqlite, WAL, foreign keys on)
        ↓
src/server/db.ts                connection, append-only migrations, idempotent seed
src/lib/                        pure logic + canonical types (no I/O)
```

- **Server functions** are the trust boundary. Every operation has a zod schema;
  no SQL lives outside `repo.ts`.
- **Migrations** are append-only strings applied through `PRAGMA user_version`.
  The catalog is seeded with `INSERT OR IGNORE` by stable slug.
- **Merge rule:** the curated catalog wins ties. Runtime enrichment only fills
  empty fields, and an explicit poisonous value wins over a conflicting or
  missing one.
- **Pure logic** in `src/lib/` covers zone comparison, care due dates, planting
  window wrap-around, companion conflicts and the catalog/user merge, so it is
  unit-tested without a database.

### Data model

- `garden` — one row: country, name, location label, canonical minimum winter
  temperature and display zone label.
- `catalog_plants` — curated seed/migration-only reference data; one stable slug
  per plant, plus full detail, companions, external refs and image credits.
- `plant_enrichment_cache` — runtime-written lookup results keyed by normalised
  query, with `fetched_at` and per-field source metadata. Kept separate from the
  catalog and merged at read time.
- `api_usage` — source/date/count, used to enforce free-tier budgets.
- `my_plants` — logged plants: optional catalog reference, planted date, spot,
  nullable indoor/outdoor, favourite, status, per-plant cadences, notes, private
  detail JSON for manual plants, and the optional packet image BLOB.
- `care_events` — plant, kind (water/fertilise/note), date and note.
- `photos` — progress photo timeline: plant, upload date, caption, content type
  and bytes.

## Testing

```sh
bun run test:all   # typecheck → lint → vitest (unit + integration) → Playwright e2e
```

- **Unit** (`tests/unit/`): zone bands and fit logic, ISO date maths, care due
  dates, planting windows including year-boundary wrap, detail merge precedence,
  companion conflict detection, and zod schemas.
- **Integration** (`tests/integration/`): the real repo against a real SQLite
  file in a temp directory — migrations, idempotent seeding, garden/plant CRUD,
  care history, photo and packet BLOBs, enrichment cache and API budget; plus
  enrichment with stubbed fetch covering cache reuse, free-range skip, budget
  exhaustion, ALA filtering and offline degradation.
- **E2E** (`e2e/`, Playwright): the production build served on
  `127.0.0.1:3100` with a fresh throwaway database. One worker, no retries,
  `en-GB` locale and UTC time. Covers first-run setup, zone warnings, indoor and
  unknown-fit states, overdue care, a wrap-across-year replant reminder, progress
  photo round-trip, packet photo rendering and catalog safety warnings.

`FLEUR_TODAY` pins "today" for deterministic care/replant runs; it is only set by
the test config.

## CI/CD

- `ci.yml`: on push/PR to `main` — parallel **check** (typecheck, lint, unit +
  integration) and **e2e** jobs on Bun 1.4.4, with per-ref concurrency.
- `docker.yml`: on push to `main` and `v*` tags — builds the multi-stage image
  and pushes to Docker Hub as `latest` (default branch), short SHA and the semver
  tag (`DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN` secrets).

## Deliberately not built (v1)

- No auth, multi-user support or telemetry.
- No weather or rain integration; watering is schedule-driven.
- No geocoding or GPS — zone is a manual band pick.
- No AI features, photo identification, pest diagnosis or purchase links.
- No photo backdating, editing, cropping or quotas.
- No automatic catalog imports or bulk enrichment. The catalog is curated and
  seeded; external lookups are one plant at a time and cached.

Phase 2 ideas (Pl@ntNet photo ID, AI-assisted care summaries and pest help) are
described in [SPEC.md](SPEC.md). Source research and limits live in
[docs/data-sources.md](docs/data-sources.md).

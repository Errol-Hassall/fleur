import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { SEED_CATALOG } from './seed-data'

const MIGRATIONS: string[] = [
  `
CREATE TABLE garden (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  country TEXT NOT NULL,
  name TEXT NOT NULL,
  location_label TEXT NOT NULL,
  min_winter_temp_c REAL NOT NULL,
  zone_label TEXT NOT NULL,
  us_zip TEXT
);

CREATE TABLE catalog_plants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  common_name TEXT NOT NULL,
  scientific_name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  min_temp_c REAL,
  max_temp_c REAL,
  zone_label TEXT,
  indoor INTEGER,
  cycle TEXT NOT NULL,
  planting_months_nh TEXT NOT NULL DEFAULT '[]',
  planting_months_sh TEXT NOT NULL DEFAULT '[]',
  flowering_season TEXT,
  harvest_season TEXT,
  sunlight TEXT NOT NULL,
  water_every_days INTEGER,
  watering_benchmark TEXT,
  fert_every_weeks INTEGER,
  fert_note TEXT,
  pruning_months TEXT NOT NULL DEFAULT '[]',
  pruning_count_note TEXT,
  maintenance TEXT,
  care_level TEXT,
  growth_rate TEXT,
  drought_tolerant INTEGER,
  salt_tolerant INTEGER,
  soil TEXT,
  dimensions TEXT,
  poisonous_to_humans INTEGER,
  poisonous_to_pets INTEGER,
  edible_fruit INTEGER,
  edible_leaf INTEGER,
  medicinal INTEGER,
  attracts TEXT NOT NULL DEFAULT '[]',
  propagation TEXT NOT NULL DEFAULT '[]',
  good_companions TEXT NOT NULL DEFAULT '[]',
  bad_companions TEXT NOT NULL DEFAULT '[]',
  common_problems TEXT NOT NULL DEFAULT '[]',
  image_url TEXT,
  image_license TEXT,
  image_attribution TEXT,
  gbif_key INTEGER,
  usda_symbol TEXT
);

CREATE TABLE plant_enrichment_cache (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  query_key TEXT NOT NULL UNIQUE,
  common_name TEXT NOT NULL,
  scientific_name TEXT,
  gbif_key INTEGER,
  ala_guid TEXT,
  perenual_id INTEGER,
  data TEXT NOT NULL,
  source_meta TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);

CREATE TABLE api_usage (
  source TEXT NOT NULL,
  date TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (source, date)
);

CREATE TABLE my_plants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  catalog_id INTEGER REFERENCES catalog_plants(id) ON DELETE SET NULL,
  planted_at TEXT NOT NULL,
  spot TEXT NOT NULL DEFAULT '',
  indoor INTEGER,
  is_favourite INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'growing' CHECK (status IN ('growing', 'finished', 'dead')),
  water_every_days INTEGER,
  fert_every_weeks INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  details TEXT,
  packet_image BLOB,
  packet_image_content_type TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE care_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plant_id INTEGER NOT NULL REFERENCES my_plants(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('water', 'fertilise', 'note')),
  at TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plant_id INTEGER NOT NULL REFERENCES my_plants(id) ON DELETE CASCADE,
  taken_at TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  content_type TEXT NOT NULL,
  data BLOB NOT NULL
);

CREATE INDEX idx_care_events_plant ON care_events(plant_id, at);
CREATE INDEX idx_photos_plant ON photos(plant_id, taken_at);
CREATE INDEX idx_my_plants_catalog ON my_plants(catalog_id);
`,
]

let singleton: DatabaseSync | null = null

export function databasePath(): string {
  return resolve(process.env.DATABASE_PATH ?? 'data/fleur.db')
}

function migrate(db: DatabaseSync): void {
  const row = db.prepare('PRAGMA user_version').get() as
    | { user_version?: number }
    | undefined
  const current = Number(row?.user_version ?? 0)
  for (let index = current; index < MIGRATIONS.length; index += 1) {
    const sql = MIGRATIONS[index]
    if (!sql) continue
    db.exec('BEGIN')
    try {
      db.exec(sql)
      db.exec(`PRAGMA user_version = ${index + 1}`)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
}

function seed(db: DatabaseSync): void {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO catalog_plants (
      slug, common_name, scientific_name, category, description,
      min_temp_c, max_temp_c, zone_label, indoor, cycle,
      planting_months_nh, planting_months_sh, flowering_season, harvest_season,
      sunlight, water_every_days, watering_benchmark, fert_every_weeks, fert_note,
      pruning_months, pruning_count_note, maintenance, care_level, growth_rate,
      drought_tolerant, salt_tolerant, soil, dimensions,
      poisonous_to_humans, poisonous_to_pets, edible_fruit, edible_leaf, medicinal,
      attracts, propagation, good_companions, bad_companions, common_problems,
      image_url, image_license, image_attribution, gbif_key, usda_symbol
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?
    )
  `)

  const bit = (value: boolean | null): number | null =>
    value === null ? null : value ? 1 : 0

  for (const plant of SEED_CATALOG) {
    insert.run(
      plant.slug,
      plant.commonName,
      plant.scientificName,
      plant.category,
      plant.description,
      plant.minTempC,
      plant.maxTempC,
      plant.zoneLabel,
      bit(plant.indoor),
      plant.cycle,
      JSON.stringify(plant.plantingMonthsNh),
      JSON.stringify(plant.plantingMonthsSh),
      plant.floweringSeason,
      plant.harvestSeason,
      plant.sunlight,
      plant.waterEveryDays,
      plant.wateringBenchmark,
      plant.fertEveryWeeks,
      plant.fertNote,
      JSON.stringify(plant.pruningMonths),
      plant.pruningCountNote,
      plant.maintenance,
      plant.careLevel,
      plant.growthRate,
      bit(plant.droughtTolerant),
      bit(plant.saltTolerant),
      plant.soil,
      plant.dimensions,
      bit(plant.poisonousToHumans),
      bit(plant.poisonousToPets),
      bit(plant.edibleFruit),
      bit(plant.edibleLeaf),
      bit(plant.medicinal),
      JSON.stringify(plant.attracts),
      JSON.stringify(plant.propagation),
      JSON.stringify(plant.goodCompanions),
      JSON.stringify(plant.badCompanions),
      JSON.stringify(plant.commonProblems),
      plant.imageUrl,
      plant.imageLicense,
      plant.imageAttribution,
      plant.gbifKey,
      plant.usdaSymbol,
    )
  }
}

export function getDb(): DatabaseSync {
  if (singleton) return singleton
  const path = databasePath()
  mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  migrate(db)
  seed(db)
  singleton = db
  return db
}

export function closeDb(): void {
  if (!singleton) return
  singleton.close()
  singleton = null
}

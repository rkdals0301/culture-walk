CREATE TABLE IF NOT EXISTS cultures (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  source_key TEXT,
  classification TEXT,
  date TEXT,
  end_date TEXT,
  etc_description TEXT,
  gu_name TEXT,
  homepage_detail_address TEXT,
  is_free TEXT,
  lat REAL,
  lng REAL,
  main_image TEXT,
  homepage_address TEXT,
  organization_name TEXT,
  place TEXT,
  performer_information TEXT,
  program_introduction TEXT,
  registration_date TEXT,
  start_date TEXT,
  theme_classification TEXT,
  register TEXT,
  title TEXT,
  use_fee TEXT,
  use_target TEXT,
  is_active INTEGER DEFAULT 1 NOT NULL,
  last_seen_at TEXT,
  missing_snapshot_count INTEGER DEFAULT 0 NOT NULL,
  deactivated_at TEXT,
  detail_refresh_requested_at TEXT,
  detail_refresh_priority INTEGER DEFAULT 0 NOT NULL,
  detail_sync_fail_count INTEGER DEFAULT 0 NOT NULL,
  detail_next_retry_at TEXT,
  detail_last_error TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS cultures_start_date_idx ON cultures(start_date);
CREATE INDEX IF NOT EXISTS cultures_end_date_idx ON cultures(end_date);
CREATE UNIQUE INDEX IF NOT EXISTS cultures_source_key_idx ON cultures(source_key);
CREATE INDEX IF NOT EXISTS cultures_active_end_date_idx ON cultures(is_active, end_date);
CREATE INDEX IF NOT EXISTS cultures_detail_refresh_idx
ON cultures(is_active, detail_refresh_priority, detail_refresh_requested_at);

CREATE TRIGGER IF NOT EXISTS protect_active_cultures_from_delete
BEFORE DELETE ON cultures
WHEN OLD.is_active = 1
BEGIN
  SELECT RAISE(ABORT, 'active cultures must be deactivated before deletion');
END;

CREATE TABLE IF NOT EXISTS initialize_sync_locks (
  name TEXT PRIMARY KEY,
  owner_token TEXT NOT NULL,
  acquired_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
  expires_at TEXT NOT NULL
);

-- No longer used: snapshots are compared in the Worker. Production still has the empty table.
CREATE TABLE IF NOT EXISTS culture_sync_staging (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  sync_run_key TEXT NOT NULL,
  source_key TEXT NOT NULL,
  classification TEXT,
  date TEXT,
  end_date TEXT,
  etc_description TEXT,
  gu_name TEXT,
  homepage_detail_address TEXT,
  is_free TEXT,
  lat REAL,
  lng REAL,
  main_image TEXT,
  homepage_address TEXT,
  organization_name TEXT,
  place TEXT,
  performer_information TEXT,
  program_introduction TEXT,
  registration_date TEXT,
  start_date TEXT,
  theme_classification TEXT,
  register TEXT,
  title TEXT,
  use_fee TEXT,
  use_target TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS culture_sync_staging_run_source_key_idx
ON culture_sync_staging(sync_run_key, source_key);
CREATE INDEX IF NOT EXISTS culture_sync_staging_run_key_idx ON culture_sync_staging(sync_run_key);

CREATE TABLE IF NOT EXISTS culture_sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  trigger TEXT NOT NULL,
  status TEXT NOT NULL,
  fetched_count INTEGER DEFAULT 0 NOT NULL,
  normalized_count INTEGER DEFAULT 0 NOT NULL,
  staged_count INTEGER DEFAULT 0 NOT NULL,
  inserted_count INTEGER DEFAULT 0 NOT NULL,
  updated_count INTEGER DEFAULT 0 NOT NULL,
  reactivated_count INTEGER DEFAULT 0 NOT NULL,
  deactivated_count INTEGER DEFAULT 0 NOT NULL,
  skipped_count INTEGER DEFAULT 0 NOT NULL,
  error_message TEXT,
  started_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS culture_sync_runs_started_at_idx ON culture_sync_runs(started_at);

CREATE TABLE IF NOT EXISTS culture_tour_api_details (
  source_key TEXT PRIMARY KEY NOT NULL,
  source_modified_at TEXT,
  common_json TEXT DEFAULT '{}' NOT NULL,
  intro_json TEXT DEFAULT '{}' NOT NULL,
  info_json TEXT DEFAULT '[]' NOT NULL,
  images_json TEXT DEFAULT '[]' NOT NULL,
  is_complete INTEGER DEFAULT 0 NOT NULL,
  synced_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS culture_translations (
  source_key TEXT PRIMARY KEY NOT NULL,
  -- 'official' (Korea Tourism Organization), 'machine' (Workers AI) or 'failed'
  origin TEXT NOT NULL,
  -- official: contentid and modified time. Otherwise: registration_date of the translated Korean row.
  source_version TEXT,
  title TEXT DEFAULT '' NOT NULL,
  place TEXT DEFAULT '' NOT NULL,
  texts_json TEXT DEFAULT '{}' NOT NULL,
  fail_count INTEGER DEFAULT 0 NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS culture_translation_days (
  day TEXT PRIMARY KEY NOT NULL,
  neurons INTEGER DEFAULT 0 NOT NULL,
  official_synced_at TEXT
);

CREATE TABLE IF NOT EXISTS culture_accessibility (
  source_key TEXT PRIMARY KEY NOT NULL,
  -- 'event' (registered for the event itself) or 'venue' (registered for the place it is held at)
  basis TEXT NOT NULL,
  place_name TEXT DEFAULT '' NOT NULL,
  -- basis, contentid and modified time in the barrier-free service
  source_version TEXT NOT NULL,
  -- '{}' when the source has an entry without any accessibility text
  fields_json TEXT DEFAULT '{}' NOT NULL,
  updated_at TEXT NOT NULL
);

-- One row per UTC day on which the whole barrier-free list was checked.
CREATE TABLE IF NOT EXISTS culture_accessibility_days (
  day TEXT PRIMARY KEY NOT NULL,
  synced_at TEXT NOT NULL
);

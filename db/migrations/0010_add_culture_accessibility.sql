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

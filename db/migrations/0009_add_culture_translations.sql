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

-- One row per UTC day, the period of the free Workers AI allowance.
CREATE TABLE IF NOT EXISTS culture_translation_days (
  day TEXT PRIMARY KEY NOT NULL,
  neurons INTEGER DEFAULT 0 NOT NULL,
  official_synced_at TEXT
);

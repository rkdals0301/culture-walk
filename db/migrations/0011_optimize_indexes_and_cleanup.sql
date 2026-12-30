-- Drop duplicate and unused indexes to cut D1 write amplification and size.
DROP INDEX IF EXISTS cultures_source_key_unique;
DROP INDEX IF EXISTS cultures_start_date_idx;
DROP INDEX IF EXISTS cultures_end_date_idx;
DROP INDEX IF EXISTS cultures_map_viewport_idx;
DROP INDEX IF EXISTS culture_sync_runs_started_at_idx;

-- Remove obsolete staging table no longer used by snapshot sync.
DROP TABLE IF EXISTS culture_sync_staging;

-- Add targeted indexes for source-prefixed detail sync and venue coordinate backfill.
CREATE INDEX IF NOT EXISTS cultures_active_source_key_idx
  ON cultures(is_active, source_key);

CREATE INDEX IF NOT EXISTS cultures_missing_coords_venue_idx
  ON cultures(place, gu_name)
  WHERE lat IS NULL;

-- Reclaim orphaned JSON blobs left behind after old cultures rows were deleted.
DELETE FROM culture_tour_api_details
WHERE source_key NOT IN (SELECT source_key FROM cultures WHERE source_key IS NOT NULL);

DELETE FROM culture_translations
WHERE source_key NOT IN (SELECT source_key FROM cultures WHERE source_key IS NOT NULL);

DELETE FROM culture_accessibility
WHERE source_key NOT IN (SELECT source_key FROM cultures WHERE source_key IS NOT NULL);

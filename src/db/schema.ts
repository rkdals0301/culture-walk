import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const cultures = sqliteTable(
  'cultures',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sourceKey: text('source_key'),
    classification: text('classification'),
    date: text('date'),
    endDate: text('end_date'),
    etcDescription: text('etc_description'),
    guName: text('gu_name'),
    homepageDetailAddress: text('homepage_detail_address'),
    isFree: text('is_free'),
    lat: real('lat'),
    lng: real('lng'),
    mainImage: text('main_image'),
    homepageAddress: text('homepage_address'),
    organizationName: text('organization_name'),
    place: text('place'),
    performerInformation: text('performer_information'),
    programIntroduction: text('program_introduction'),
    registrationDate: text('registration_date'),
    startDate: text('start_date'),
    themeClassification: text('theme_classification'),
    register: text('register'),
    title: text('title'),
    useFee: text('use_fee'),
    useTarget: text('use_target'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    lastSeenAt: text('last_seen_at'),
    missingSnapshotCount: integer('missing_snapshot_count').notNull().default(0),
    deactivatedAt: text('deactivated_at'),
    detailRefreshRequestedAt: text('detail_refresh_requested_at'),
    detailRefreshPriority: integer('detail_refresh_priority').notNull().default(0),
    detailSyncFailCount: integer('detail_sync_fail_count').notNull().default(0),
    detailNextRetryAt: text('detail_next_retry_at'),
    detailLastError: text('detail_last_error'),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  table => ({
    sourceKeyIdx: uniqueIndex('cultures_source_key_idx').on(table.sourceKey),
    startDateIdx: index('cultures_start_date_idx').on(table.startDate),
    endDateIdx: index('cultures_end_date_idx').on(table.endDate),
    activeEndDateIdx: index('cultures_active_end_date_idx').on(table.isActive, table.endDate),
    mapViewportIdx: index('cultures_map_viewport_idx').on(table.isActive, table.endDate, table.lat, table.lng),
    detailRefreshIdx: index('cultures_detail_refresh_idx').on(table.isActive, table.detailRefreshPriority, table.detailRefreshRequestedAt),
  })
);

export const cultureSyncRuns = sqliteTable(
  'culture_sync_runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    trigger: text('trigger').notNull(),
    status: text('status').notNull(),
    fetchedCount: integer('fetched_count').notNull().default(0),
    normalizedCount: integer('normalized_count').notNull().default(0),
    stagedCount: integer('staged_count').notNull().default(0),
    insertedCount: integer('inserted_count').notNull().default(0),
    updatedCount: integer('updated_count').notNull().default(0),
    reactivatedCount: integer('reactivated_count').notNull().default(0),
    deactivatedCount: integer('deactivated_count').notNull().default(0),
    skippedCount: integer('skipped_count').notNull().default(0),
    errorMessage: text('error_message'),
    startedAt: text('started_at').notNull().default(sql`CURRENT_TIMESTAMP`),
    completedAt: text('completed_at'),
  },
  table => ({
    startedAtIdx: index('culture_sync_runs_started_at_idx').on(table.startedAt),
  })
);

export const cultureTourApiDetails = sqliteTable('culture_tour_api_details', {
  sourceKey: text('source_key').primaryKey(),
  sourceModifiedAt: text('source_modified_at'),
  commonJson: text('common_json').notNull().default('{}'),
  introJson: text('intro_json').notNull().default('{}'),
  infoJson: text('info_json').notNull().default('[]'),
  imagesJson: text('images_json').notNull().default('[]'),
  isComplete: integer('is_complete', { mode: 'boolean' }).notNull().default(false),
  syncedAt: text('synced_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const cultureTranslations = sqliteTable('culture_translations', {
  sourceKey: text('source_key').primaryKey(),
  origin: text('origin').notNull(),
  sourceVersion: text('source_version'),
  title: text('title').notNull().default(''),
  place: text('place').notNull().default(''),
  textsJson: text('texts_json').notNull().default('{}'),
  failCount: integer('fail_count').notNull().default(0),
  updatedAt: text('updated_at').notNull(),
});

export const cultureTranslationDays = sqliteTable('culture_translation_days', {
  day: text('day').primaryKey(),
  neurons: integer('neurons').notNull().default(0),
  officialSyncedAt: text('official_synced_at'),
});

export const cultureAccessibility = sqliteTable('culture_accessibility', {
  sourceKey: text('source_key').primaryKey(),
  basis: text('basis').notNull(),
  placeName: text('place_name').notNull().default(''),
  sourceVersion: text('source_version').notNull(),
  fieldsJson: text('fields_json').notNull().default('{}'),
  updatedAt: text('updated_at').notNull(),
});

export const cultureAccessibilityDays = sqliteTable('culture_accessibility_days', {
  day: text('day').primaryKey(),
  syncedAt: text('synced_at').notNull(),
});

export type CultureRow = typeof cultures.$inferSelect;
export type NewCultureRow = typeof cultures.$inferInsert;
export type CultureTourApiDetailsRow = typeof cultureTourApiDetails.$inferSelect;

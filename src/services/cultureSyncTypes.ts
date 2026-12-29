import { NewCultureRow } from '@/db/schema';
import type { RuntimeEnv } from '@/server/runtimeTypes';

export type {
  CultureCacheBinding,
  D1AllResult,
  D1Binding,
  D1Statement,
  RuntimeDeps,
  RuntimeEnv,
} from '@/server/runtimeTypes';

export const INITIAL_PAGE_NUMBER = 1;
export const PAGE_SIZE = 500;
export const BATCH_SIZE = 100;
export const STAGING_STATEMENTS_PER_BATCH = 10;
export const RETRY_LIMIT = 3;
export const SOURCE_REQUEST_RETRY_LIMIT = 2;
export const SOURCE_PAGE_CONCURRENCY = 3;
export const SOURCE_REQUEST_TIMEOUT_MS = 8_000;
export const SOURCE_RETRY_BACKOFF_BASE_MS = 250;
export const SOURCE_SNAPSHOT_DEADLINE_MS = 60_000;
export const SOURCE_DETAIL_DEADLINE_MS = 20_000;
export const SOURCE_DETAIL_REFRESH_DEADLINE_MS = 60_000;
export const INITIALIZE_LOCK_TABLE = 'initialize_sync_locks';
export const INITIALIZE_LOCK_NAME = 'initialize-sync-lock';
export const INITIALIZE_LOCK_TTL_MINUTES = 30;
export const INITIALIZE_LOCK_LEASE_LOST_MESSAGE = 'Culture snapshot lock lease was lost';
export const STAGING_TABLE = 'culture_sync_staging';
export const MIN_VALID_COORDINATE_COUNT = 5;
export const MIN_VALID_COORDINATE_RATIO = 0.8;
export const MAX_SKIPPED_ROW_RATIO = 0.01;
export const MIN_SNAPSHOT_EXISTING_RATIO = 0.7;
export const INACTIVE_RETENTION_DAYS = 90;
export const KOREA_LAT_MIN = 33;
export const KOREA_LAT_MAX = 39.8;
export const KOREA_LNG_MIN = 124;
export const KOREA_LNG_MAX = 132;
export const TOUR_API_BASE_URL = 'https://apis.data.go.kr/B551011/KorService2';

export const TOUR_API_ENGLISH_BASE_URL = 'https://apis.data.go.kr/B551011/EngService2';
export const TOUR_API_ENGLISH_FESTIVAL_TYPE_ID = '85';

export const TOUR_API_ACCESSIBILITY_BASE_URL = 'https://apis.data.go.kr/B551011/KorWithService2';

export const CULTURE_INFO_API_BASE_URL = 'https://apis.data.go.kr/B553457/cultureinfo';

export const toCount = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export type TourApiConfig = {
  baseUrl: string;
  serviceKey: string;
};
export type TourApiRequestOptions = {
  deadlineAt?: number;
  requestTimeoutMs?: number;
};
export type WorkerEnv = RuntimeEnv;
export type InsertStats = { inserted: number; skipped: number };
export type SnapshotStats = {
  inserted: number;
  updated: number;
  reactivated: number;
  deactivated: number;
  staged: number;
  skipped: number;
};
export type SyncResult = {
  runId: number | null;
  fetched: number;
  inserted: number;
  updated: number;
  reactivated: number;
  deactivated: number;
  skipped: number;
  normalized: number;
  deduplicated: number;
  invalidCoordinates: number;
  invalidDates: number;
  missingRequiredFields: number;
};

export const STAGING_COLUMNS = [
  'source_key',
  'classification',
  'date',
  'end_date',
  'etc_description',
  'gu_name',
  'homepage_detail_address',
  'is_free',
  'lat',
  'lng',
  'main_image',
  'homepage_address',
  'organization_name',
  'place',
  'performer_information',
  'program_introduction',
  'registration_date',
  'start_date',
  'theme_classification',
  'register',
  'title',
  'use_fee',
  'use_target',
] as const;

export const toStagingValues = (row: NewCultureRow) => [
  row.sourceKey ?? null,
  row.classification ?? null,
  row.date ?? null,
  row.endDate ?? null,
  row.etcDescription ?? null,
  row.guName ?? null,
  row.homepageDetailAddress ?? null,
  row.isFree ?? null,
  row.lat ?? null,
  row.lng ?? null,
  row.mainImage ?? null,
  row.homepageAddress ?? null,
  row.organizationName ?? null,
  row.place ?? null,
  row.performerInformation ?? null,
  row.programIntroduction ?? null,
  row.registrationDate ?? null,
  row.startDate ?? null,
  row.themeClassification ?? null,
  row.register ?? null,
  row.title ?? null,
  row.useFee ?? null,
  row.useTarget ?? null,
];

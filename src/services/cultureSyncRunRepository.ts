import { D1Binding, INITIALIZE_LOCK_TTL_MINUTES, SyncResult } from './cultureSyncTypes';

const toRunId = (value: unknown) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

export interface CultureSyncRunState {
  id: number;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
}

const parseSyncRunRow = (row: Record<string, unknown> | undefined): CultureSyncRunState | null => {
  const id = toRunId(row?.id);
  if (!row || id === null || typeof row.status !== 'string') return null;
  return {
    id,
    status: row.status,
    startedAt: typeof row.startedAt === 'string' ? row.startedAt : null,
    completedAt: typeof row.completedAt === 'string' ? row.completedAt : null,
  };
};

export const readLatestCultureSyncRun = async (d1: D1Binding): Promise<CultureSyncRunState | null> => {
  const result = await d1.prepare(`
    SELECT id, status,
           strftime('%Y-%m-%dT%H:%M:%fZ', started_at) AS startedAt,
           strftime('%Y-%m-%dT%H:%M:%fZ', completed_at) AS completedAt
    FROM culture_sync_runs
    ORDER BY id DESC
    LIMIT 1
  `).all();
  return parseSyncRunRow(result.results?.[0]);
};

export const readLatestSuccessfulCultureSyncRun = async (d1: D1Binding): Promise<CultureSyncRunState | null> => {
  const result = await d1.prepare(`
    SELECT id, status,
           strftime('%Y-%m-%dT%H:%M:%fZ', started_at) AS startedAt,
           strftime('%Y-%m-%dT%H:%M:%fZ', completed_at) AS completedAt
    FROM culture_sync_runs
    WHERE status = 'success'
    ORDER BY id DESC
    LIMIT 1
  `).all();
  return parseSyncRunRow(result.results?.[0]);
};

export const createCultureSyncRun = async (d1: D1Binding, trigger: string) => {
  await d1
    .prepare(
      `UPDATE culture_sync_runs
       SET status = 'failed',
           error_message = '동기화 실행 제한 시간을 초과했습니다.',
           completed_at = CURRENT_TIMESTAMP
       WHERE status = 'running'
         AND datetime(started_at) <= datetime('now', '-${INITIALIZE_LOCK_TTL_MINUTES} minutes')`
    )
    .run();

  const result = await d1
    .prepare(
      `INSERT INTO culture_sync_runs (trigger, status)
       VALUES (?, 'running')
       RETURNING id`
    )
    .bind(trigger)
    .all();

  return toRunId(result.results?.[0]?.id);
};

export const completeCultureSyncRun = async (d1: D1Binding, runId: number, result: SyncResult) => {
  await d1
    .prepare(
      `UPDATE culture_sync_runs
       SET status = 'success',
           fetched_count = ?,
           normalized_count = ?,
           staged_count = ?,
           inserted_count = ?,
           updated_count = ?,
           reactivated_count = ?,
           deactivated_count = ?,
           skipped_count = ?,
           completed_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
    .bind(
      result.fetched,
      result.normalized,
      result.deduplicated,
      result.inserted,
      result.updated,
      result.reactivated,
      result.deactivated,
      result.skipped,
      runId
    )
    .run();
};

export const failCultureSyncRun = async (d1: D1Binding, runId: number, error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown sync error';
  await d1
    .prepare(
      `UPDATE culture_sync_runs
       SET status = 'failed', error_message = ?, completed_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
    .bind(message.slice(0, 1000), runId)
    .run();
};

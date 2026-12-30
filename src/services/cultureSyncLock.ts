import {
  D1Binding,
  INITIALIZE_LOCK_LEASE_LOST_MESSAGE,
  INITIALIZE_LOCK_NAME,
  INITIALIZE_LOCK_TABLE,
  INITIALIZE_LOCK_TTL_MINUTES,
  WorkerEnv,
} from './cultureSyncTypes';

export const getD1Binding = (env: WorkerEnv) => {
  return env.DB ?? null;
};

const ensuredLockTables = new WeakSet<object>();

const ensureInitializeLockTable = async (d1: D1Binding) => {
  if (ensuredLockTables.has(d1)) return;
  await d1
    .prepare(
      `CREATE TABLE IF NOT EXISTS ${INITIALIZE_LOCK_TABLE} (
        name TEXT PRIMARY KEY,
        owner_token TEXT NOT NULL,
        acquired_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        expires_at TEXT NOT NULL
      )`
    )
    .run();
  ensuredLockTables.add(d1);
};

export const acquireInitializeLock = async (env: WorkerEnv) => {
  const d1 = getD1Binding(env);
  if (!d1) {
    return crypto.randomUUID();
  }

  await ensureInitializeLockTable(d1);
  const ownerToken = crypto.randomUUID();

  await d1
    .prepare(
      `DELETE FROM ${INITIALIZE_LOCK_TABLE}
       WHERE name = ?
         AND datetime(expires_at) <= datetime('now')`
    )
    .bind(INITIALIZE_LOCK_NAME)
    .run();

  const result = await d1
    .prepare(
      `INSERT INTO ${INITIALIZE_LOCK_TABLE} (name, owner_token, acquired_at, expires_at)
       VALUES (?, ?, CURRENT_TIMESTAMP, datetime('now', '+${INITIALIZE_LOCK_TTL_MINUTES} minutes'))
       ON CONFLICT(name) DO NOTHING
       RETURNING owner_token`
    )
    .bind(INITIALIZE_LOCK_NAME, ownerToken)
    .all();

  return result.results?.[0]?.owner_token === ownerToken ? ownerToken : null;
};

export const releaseInitializeLock = async (
  env: WorkerEnv,
  ownerToken: string
) => {
  const d1 = getD1Binding(env);
  if (!d1) {
    return;
  }

  await d1
    .prepare(`DELETE FROM ${INITIALIZE_LOCK_TABLE} WHERE name = ? AND owner_token = ?`)
    .bind(INITIALIZE_LOCK_NAME, ownerToken)
    .run();
};

export const renewInitializeLock = async (
  env: WorkerEnv,
  ownerToken: string
) => {
  const d1 = getD1Binding(env);
  if (!d1) return true;

  const result = await d1
    .prepare(
      `UPDATE ${INITIALIZE_LOCK_TABLE}
       SET expires_at = datetime('now', '+${INITIALIZE_LOCK_TTL_MINUTES} minutes'),
           acquired_at = CURRENT_TIMESTAMP
       WHERE name = ?
         AND owner_token = ?
         AND datetime(expires_at) >= datetime('now')
       RETURNING owner_token`
    )
    .bind(INITIALIZE_LOCK_NAME, ownerToken)
    .all();

  return result.results?.[0]?.owner_token === ownerToken;
};

const LOCK_HEARTBEAT_INTERVAL_MS = Math.max(
  1_000,
  Math.floor((INITIALIZE_LOCK_TTL_MINUTES * 60 * 1000) / 3)
);

const MIN_LOCK_RENEW_THROTTLE_MS = 5 * 60 * 1000;

export const startInitializeLockHeartbeat = (
  env: WorkerEnv,
  ownerToken: string,
  intervalMs = LOCK_HEARTBEAT_INTERVAL_MS
) => {
  let leaseLost = false;
  let renewal: Promise<boolean> | null = null;
  let lastRenewedAt = 0;

  const renew = async (force = false) => {
    if (leaseLost) return false;
    if (!force && lastRenewedAt > 0 && Date.now() - lastRenewedAt < MIN_LOCK_RENEW_THROTTLE_MS) {
      return true;
    }
    if (renewal) return renewal;

    renewal = renewInitializeLock(env, ownerToken)
      .then(renewed => {
        if (!renewed) leaseLost = true;
        else lastRenewedAt = Date.now();
        return renewed;
      })
      .catch(error => {
        leaseLost = true;
        console.error('동기화 락 갱신 실패:', error);
        return false;
      })
      .finally(() => {
        renewal = null;
      });

    return renewal;
  };

  const ensureHeld = async () => {
    if (!(await renew(true))) {
      throw new Error(INITIALIZE_LOCK_LEASE_LOST_MESSAGE);
    }
  };

  const timer = setInterval(() => {
    void renew(true);
  }, Math.max(1, intervalMs));

  return {
    renew: () => renew(false),
    ensureHeld,
    stop: async () => {
      clearInterval(timer);
      if (renewal) await renewal;
    },
  };
};

export interface InitializeLockLease {
  renew: () => Promise<boolean>;
  ensureHeld: () => Promise<void>;
}

export type InitializeLockRunResult<T> =
  | { acquired: false; value: null }
  | { acquired: true; value: T };

export const runWithInitializeLock = async <T>(
  env: WorkerEnv,
  task: (lease: InitializeLockLease) => Promise<T>
): Promise<InitializeLockRunResult<T>> => {
  const ownerToken = await acquireInitializeLock(env);
  if (!ownerToken) return { acquired: false, value: null };

  const heartbeat = startInitializeLockHeartbeat(env, ownerToken);
  try {
    await heartbeat.ensureHeld();
    return {
      acquired: true,
      value: await task({ renew: heartbeat.renew, ensureHeld: heartbeat.ensureHeld }),
    };
  } finally {
    try {
      await heartbeat.stop();
    } catch (error) {
      console.error('동기화 락 heartbeat 종료 실패:', error);
    }

    try {
      await releaseInitializeLock(env, ownerToken);
    } catch (error) {
      console.error('동기화 락 해제 실패:', error);
    }
  }
};

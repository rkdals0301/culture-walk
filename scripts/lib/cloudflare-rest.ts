import type { AiBinding, CultureCacheBinding, D1AllResult, D1Binding, D1Statement } from '@/server/runtimeTypes';

interface CloudflareApiError {
  code?: number;
  message?: string;
}

interface CloudflareApiEnvelope<T> {
  success: boolean;
  errors?: CloudflareApiError[];
  result: T;
}

interface D1QueryResultPayload {
  results?: Array<Record<string, unknown>>;
  success?: boolean;
  meta?: Record<string, unknown>;
}

const CF_API_BASE = 'https://api.cloudflare.com/client/v4';
const MAX_RETRY_ATTEMPTS = 4;
const RETRY_BASE_DELAY_MS = 500;
const D1_MAX_BOUND_PARAMS = 96;
const D1_HOMOGENEOUS_BATCH_CONCURRENCY = 6;

const SINGLE_ROW_INSERT_PATTERN =
  /^(\s*insert\s+(?:or\s+\w+\s+)?into\s+[\s\S]+?\bvalues\s*)(\(\s*\?(?:\s*,\s*\?)*\s*\))(\s*(?:on\s+conflict[\s\S]*)?);?\s*$/i;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const isRetryableStatus = (status: number) => status === 408 || status === 429 || (status >= 500 && status <= 599);

const formatErrors = (errors?: CloudflareApiError[]) =>
  !errors || errors.length === 0
    ? 'Unknown Cloudflare API error'
    : errors.map(item => `[${item.code ?? '?'}] ${item.message ?? 'error'}`).join('; ');

const callCloudflareJson = async <T>(path: string, token: string, init: RequestInit): Promise<T> => {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(`${CF_API_BASE}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
        },
      });

      const text = await response.text();
      let parsed: CloudflareApiEnvelope<T> | null = null;
      try {
        parsed = text ? (JSON.parse(text) as CloudflareApiEnvelope<T>) : null;
      } catch {
        parsed = null;
      }

      if (!response.ok || !parsed?.success) {
        const error = new Error(
          `Cloudflare API ${path} failed (${response.status}): ${parsed ? formatErrors(parsed.errors) : text.slice(0, 300)}`
        );
        if (isRetryableStatus(response.status) && attempt < MAX_RETRY_ATTEMPTS) {
          lastError = error;
          await sleep(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
          continue;
        }
        throw error;
      }

      return parsed.result;
    } catch (error) {
      lastError = error;
      if (attempt < MAX_RETRY_ATTEMPTS && !(error instanceof Error && error.message.startsWith('Cloudflare API '))) {
        await sleep(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
        continue;
      }
      throw error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Cloudflare API request failed');
};

interface BoundStatement extends D1Statement {
  sql: string;
  params: unknown[];
}

interface CoalescedInsertChunk {
  sql: string;
  params: unknown[];
}

const tryCoalesceHomogeneousInserts = (statements: BoundStatement[]): CoalescedInsertChunk[] | null => {
  if (statements.length < 2) return null;

  const firstSql = statements[0].sql;
  const match = SINGLE_ROW_INSERT_PATTERN.exec(firstSql);
  if (!match) return null;

  const [, prefix, tuplePlaceholder, suffix] = match;
  if (prefix.includes('?') || suffix.includes('?')) return null;

  const paramsPerRow = statements[0].params.length;
  const placeholderCount = (tuplePlaceholder.match(/\?/g) ?? []).length;
  if (paramsPerRow === 0 || paramsPerRow !== placeholderCount || paramsPerRow > D1_MAX_BOUND_PARAMS) {
    return null;
  }

  for (let i = 1; i < statements.length; i += 1) {
    if (statements[i].sql !== firstSql || statements[i].params.length !== paramsPerRow) {
      return null;
    }
  }

  const maxRowsPerQuery = Math.max(1, Math.floor(D1_MAX_BOUND_PARAMS / paramsPerRow));
  const chunks: CoalescedInsertChunk[] = [];

  for (let i = 0; i < statements.length; i += maxRowsPerQuery) {
    const slice = statements.slice(i, i + maxRowsPerQuery);
    const placeholders = slice.map(() => tuplePlaceholder).join(', ');
    const mergedParams: unknown[] = [];
    for (const stmt of slice) {
      mergedParams.push(...stmt.params);
    }
    chunks.push({ sql: `${prefix}${placeholders}${suffix}`, params: mergedParams });
  }

  return chunks;
};

const mapWithConcurrency = async <T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> => {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current]);
    }
  });

  await Promise.all(runners);
  return results;
};

export const createRemoteD1Binding = (options: {
  accountId: string;
  databaseId: string;
  apiToken: string;
}): D1Binding => {
  const endpoint = `/accounts/${options.accountId}/d1/database/${options.databaseId}/query`;

  const execute = async (sql: string, params: unknown[]): Promise<D1AllResult> => {
    const payload = await callCloudflareJson<D1QueryResultPayload[]>(endpoint, options.apiToken, {
      method: 'POST',
      body: JSON.stringify({ sql, params }),
    });
    const first = payload[0];
    return { results: first?.results ?? [] };
  };

  const makeStatement = (sql: string, params: unknown[] = []): BoundStatement => ({
    sql,
    params,
    bind: (...values: unknown[]) => makeStatement(sql, values),
    run: () => execute(sql, params),
    all: () => execute(sql, params),
  });

  return {
    prepare: (query: string) => makeStatement(query),
    batch: async (statements: D1Statement[]) => {
      const bound = statements as BoundStatement[];
      const coalesced = tryCoalesceHomogeneousInserts(bound);

      if (coalesced) {
        return mapWithConcurrency(coalesced, D1_HOMOGENEOUS_BATCH_CONCURRENCY, chunk =>
          execute(chunk.sql, chunk.params)
        );
      }

      const results: unknown[] = [];
      for (const stmt of bound) {
        results.push(await execute(stmt.sql, stmt.params));
      }
      return results;
    },
  };
};

export const createRemoteKvBinding = (options: {
  accountId: string;
  namespaceId: string;
  apiToken: string;
}): CultureCacheBinding => {
  const basePath = `/accounts/${options.accountId}/storage/kv/namespaces/${options.namespaceId}/values`;

  return {
    async get(key: string, type?: 'json') {
      const response = await fetch(`${CF_API_BASE}${basePath}/${encodeURIComponent(key)}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${options.apiToken}` },
      });
      if (response.status === 404) return null;
      if (!response.ok) {
        throw new Error(`KV GET ${key} failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
      }
      return type === 'json' ? response.json() : response.text();
    },
    async put(key: string, value: string, putOptions?: { expirationTtl?: number }) {
      const suffix = putOptions?.expirationTtl
        ? `?expiration_ttl=${Math.max(60, Math.floor(putOptions.expirationTtl))}`
        : '';
      const response = await fetch(`${CF_API_BASE}${basePath}/${encodeURIComponent(key)}${suffix}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${options.apiToken}`,
          'Content-Type': 'text/plain; charset=utf-8',
        },
        body: value,
      });
      if (!response.ok) {
        throw new Error(`KV PUT ${key} failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
      }
    },
  };
};

export const createRemoteAiBinding = (options: { accountId: string; apiToken: string }): AiBinding => ({
  async run(model: string, inputs: Record<string, unknown>) {
    return callCloudflareJson(`/accounts/${options.accountId}/ai/run/${model}`, options.apiToken, {
      method: 'POST',
      body: JSON.stringify(inputs),
    });
  },
});

export const purgeCloudflareHostCache = async (options: {
  zoneId: string;
  apiToken: string;
  hosts: string[];
}) => {
  await callCloudflareJson(`/zones/${options.zoneId}/purge_cache`, options.apiToken, {
    method: 'POST',
    body: JSON.stringify({ hosts: options.hosts }),
  });
};

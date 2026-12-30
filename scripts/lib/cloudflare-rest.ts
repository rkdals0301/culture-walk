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

const formatErrors = (errors?: CloudflareApiError[]) =>
  !errors || errors.length === 0
    ? 'Unknown Cloudflare API error'
    : errors.map(item => `[${item.code ?? '?'}] ${item.message ?? 'error'}`).join('; ');

const callCloudflareJson = async <T>(path: string, token: string, init: RequestInit): Promise<T> => {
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
    throw new Error(
      `Cloudflare API ${path} failed (${response.status}): ${parsed ? formatErrors(parsed.errors) : text.slice(0, 300)}`
    );
  }

  return parsed.result;
};

interface BoundStatement extends D1Statement {
  sql: string;
  params: unknown[];
}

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
      const results: unknown[] = [];
      for (const rawStmt of statements) {
        const stmt = rawStmt as BoundStatement;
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

export const createRemoteAiBinding = (options: {
  accountId: string;
  apiToken: string;
}): AiBinding => ({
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

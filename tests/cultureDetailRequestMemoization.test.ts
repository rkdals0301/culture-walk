import assert from 'node:assert/strict';
import test from 'node:test';

import type { FormattedCultureDetailLookup } from '../src/server/cultureDetailSeo';
import { createCachedCultureDetailLookupById } from '../src/server/cultureDetailSeo';
import type { D1Binding, D1Statement } from '../src/server/runtimeTypes';

test('a repeated culture lookup for the same ID loads runtime dependencies once per request', async () => {
  let dependencyLoads = 0;
  let d1Reads = 0;
  const createStatement = (): D1Statement => ({
    bind: () => createStatement(),
    run: async () => ({}),
    all: async () => {
      d1Reads += 1;
      return { results: [] };
    },
  });
  const d1Binding: D1Binding = {
    prepare: () => createStatement(),
    batch: async statements => statements.map(() => ({})),
  };
  const requestCache = (load: (id: number) => Promise<FormattedCultureDetailLookup>) => {
    const resultsById = new Map<number, Promise<FormattedCultureDetailLookup>>();
    return (id: number) => {
      const existing = resultsById.get(id);
      if (existing) return existing;

      const result = load(id);
      resultsById.set(id, result);
      return result;
    };
  };
  const lookup = createCachedCultureDetailLookupById(async () => {
    dependencyLoads += 1;
    return { d1: d1Binding };
  }, requestCache);

  const first = lookup(101);
  const second = lookup(101);
  await Promise.all([first, second]);

  assert.equal(first, second);
  assert.equal(dependencyLoads, 1);
  assert.equal(d1Reads, 1);
});

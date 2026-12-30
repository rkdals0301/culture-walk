import type { MapLibreApi, MapLibreMapInstance } from '@/types/maplibre';
import {
  MAPLIBRE_SCRIPT_ID,
  MAPLIBRE_SCRIPT_SRC,
  MAPLIBRE_STYLE_ID,
  MapLibreSdkError,
  OPENFREEMAP_DARK_STYLE_URL,
  OPENFREEMAP_LIGHT_STYLE_URL,
  applyMapLanguage,
  buildLocalizedLabelExpression,
  clusterPointsByPixelGrid,
  getOpenFreeMapStyleUrl,
  kakaoLevelToMapLibreZoom,
  loadMapLibreSdk,
  mapLibreZoomToKakaoLevel,
  resetMapLibreSdk,
} from '@/utils/mapLibreSdk';

import assert from 'node:assert/strict';
import test from 'node:test';

interface FakeNode {
  id: string;
  src?: string;
  href?: string;
  rel?: string;
  integrity?: string;
  crossOrigin?: string;
  async?: boolean;
  defer?: boolean;
  remove: () => void;
  addEventListener: (type: string, listener: () => void, options?: { once?: boolean }) => void;
  removeEventListener: (type: string, listener: () => void) => void;
  emit: (type: string) => void;
}

const createFakeDom = () => {
  let script: FakeNode | null = null;
  let style: FakeNode | null = null;
  const listeners = new Map<string, Set<() => void>>();

  const makeNode = (tag: string): FakeNode => ({
    id: tag === 'script' ? MAPLIBRE_SCRIPT_ID : MAPLIBRE_STYLE_ID,
    remove: () => {
      if (tag === 'script') script = null;
      else style = null;
    },
    addEventListener: (type, listener) => {
      const typeListeners = listeners.get(type) ?? new Set<() => void>();
      typeListeners.add(listener);
      listeners.set(type, typeListeners);
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener);
    },
    emit: type => {
      listeners.get(type)?.forEach(listener => listener());
    },
  });

  const fakeScript = makeNode('script');
  const fakeStyle = makeNode('link');

  const fakeDocument = {
    getElementById: (id: string) => {
      if (id === MAPLIBRE_SCRIPT_ID) return script;
      if (id === MAPLIBRE_STYLE_ID) return style;
      return null;
    },
    createElement: (tag: string) => (tag === 'link' ? fakeStyle : fakeScript),
    head: {
      appendChild: (node: FakeNode) => {
        if (node.id === MAPLIBRE_STYLE_ID) style = node;
        else script = node;
      },
    },
  } as unknown as Document;

  const fakeWindow = {
    clearTimeout: globalThis.clearTimeout,
    maplibregl: undefined as MapLibreApi | undefined,
    setTimeout: globalThis.setTimeout,
  };

  Object.defineProperty(globalThis, 'document', { configurable: true, value: fakeDocument });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: fakeWindow });

  return {
    fakeScript,
    getScript: () => script,
    getStyle: () => style,
    fakeWindow,
  };
};

const clearFakeDom = () => {
  resetMapLibreSdk();
  Reflect.deleteProperty(globalThis, 'document');
  Reflect.deleteProperty(globalThis, 'window');
};

test('OpenFreeMap style selection and zoom conversion stay consistent', () => {
  assert.equal(getOpenFreeMapStyleUrl(false), OPENFREEMAP_LIGHT_STYLE_URL);
  assert.equal(getOpenFreeMapStyleUrl(true), OPENFREEMAP_DARK_STYLE_URL);
  assert.equal(kakaoLevelToMapLibreZoom(13), 6);
  assert.equal(kakaoLevelToMapLibreZoom(4), 15);
  assert.equal(mapLibreZoomToKakaoLevel(6), 13);
  assert.equal(mapLibreZoomToKakaoLevel(15), 4);
});

test('applyMapLanguage updates place labels for ko/en without touching highway shields', () => {
  const calls: Array<{ layerId: string; name: string; value: unknown }> = [];
  const fakeMap = {
    getStyle: () => ({
      layers: [
        {
          id: 'label_city',
          type: 'symbol',
          layout: { 'text-field': ['concat', ['get', 'name:latin'], '\n', ['get', 'name:nonlatin']] },
        },
        {
          id: 'highway-shield-non-us',
          type: 'symbol',
          layout: { 'text-field': ['to-string', ['get', 'ref']] },
        },
      ],
    }),
    setLayoutProperty: (layerId: string, name: string, value: unknown) => {
      calls.push({ layerId, name, value });
    },
  } as unknown as MapLibreMapInstance;

  applyMapLanguage(fakeMap, 'en');
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], {
    layerId: 'label_city',
    name: 'text-field',
    value: buildLocalizedLabelExpression('en'),
  });
});

test('clusterPointsByPixelGrid merges nearby markers and preserves distant ones', () => {
  const buckets = clusterPointsByPixelGrid(
    [
      { lat: 37.5, lng: 127.0, id: 1 },
      { lat: 37.501, lng: 127.001, id: 2 },
      { lat: 35.16, lng: 129.16, id: 3 },
    ],
    ([lng, lat]) => ({ x: lng * 100, y: lat * 100 }),
    64
  );

  assert.equal(buckets.length, 2);
  const merged = buckets.find(bucket => bucket.items.length === 2);
  assert.ok(merged);
  assert.ok(Math.abs(merged.lat - 37.5005) < 0.0001);
});

test('concurrent callers share one pending SDK promise', async () => {
  const { fakeScript, fakeWindow, getScript, getStyle } = createFakeDom();

  const first = loadMapLibreSdk({ timeoutMs: 50 });
  const second = loadMapLibreSdk({ timeoutMs: 50 });

  assert.strictEqual(first, second);
  assert.equal(getScript()?.src, MAPLIBRE_SCRIPT_SRC);
  assert.ok(getStyle());

  fakeWindow.maplibregl = { Map: function MockMap() {} } as unknown as MapLibreApi;
  fakeScript.emit('load');
  const api = await Promise.all([first, second]);
  assert.strictEqual(api[0], fakeWindow.maplibregl);
  clearFakeDom();
});

test('network failures are surfaced and retry cleanup removes the failed script', async () => {
  const { fakeScript, getScript } = createFakeDom();
  const request = loadMapLibreSdk({ timeoutMs: 50 });
  fakeScript.emit('error');

  await assert.rejects(request, (error: unknown) => {
    return error instanceof MapLibreSdkError && error.code === 'network';
  });

  resetMapLibreSdk();
  assert.equal(getScript(), null);
  clearFakeDom();
});

test('SDK timeout is bounded', async () => {
  createFakeDom();
  await assert.rejects(() => loadMapLibreSdk({ timeoutMs: 5 }), (error: unknown) => {
    return error instanceof MapLibreSdkError && error.code === 'timeout';
  });
  clearFakeDom();
});

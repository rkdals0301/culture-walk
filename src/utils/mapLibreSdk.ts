import type { MapLibreApi, MapLibreMapInstance } from '@/types/maplibre';

export const MAPLIBRE_VERSION = '5.24.2';
export const MAPLIBRE_SCRIPT_ID = 'maplibre-gl-sdk';
export const MAPLIBRE_STYLE_ID = 'maplibre-gl-css';
export const MAPLIBRE_SCRIPT_SRC = `/vendor/maplibre-gl-${MAPLIBRE_VERSION}/maplibre-gl.js`;
export const MAPLIBRE_STYLE_HREF = `/vendor/maplibre-gl-${MAPLIBRE_VERSION}/maplibre-gl.css`;
export const MAPLIBRE_SCRIPT_SRI =
  'sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF';
export const MAPLIBRE_STYLE_SRI =
  'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK';

export const OPENFREEMAP_ORIGIN = 'https://tiles.openfreemap.org';
export const OPENFREEMAP_LIGHT_STYLE_URL = `${OPENFREEMAP_ORIGIN}/styles/liberty`;
export const OPENFREEMAP_DARK_STYLE_URL = `${OPENFREEMAP_ORIGIN}/styles/dark`;

export type MapLibreSdkErrorCode = 'network' | 'timeout' | 'sdk-error';

const DEFAULT_TIMEOUT_MS = 12_000;
const MIN_MAPLIBRE_ZOOM = 5;
const MAX_MAPLIBRE_ZOOM = 18;
const MIN_LEGACY_LEVEL = 1;
const MAX_LEGACY_LEVEL = 14;

const ERROR_MESSAGES: Record<MapLibreSdkErrorCode, string> = {
  network: '지도 SDK 네트워크 요청에 실패했습니다.',
  timeout: '지도 SDK 응답 시간이 초과되었습니다.',
  'sdk-error': '지도 SDK를 초기화하지 못했습니다.',
};

export class MapLibreSdkError extends Error {
  readonly code: MapLibreSdkErrorCode;

  constructor(code: MapLibreSdkErrorCode, cause?: unknown) {
    super(ERROR_MESSAGES[code], { cause });
    this.name = 'MapLibreSdkError';
    this.code = code;
  }
}

export const getOpenFreeMapStyleUrl = (isDarkMode: boolean) =>
  isDarkMode ? OPENFREEMAP_DARK_STYLE_URL : OPENFREEMAP_LIGHT_STYLE_URL;

export const kakaoLevelToMapLibreZoom = (level: number) => {
  const safeLevel = Number.isFinite(level) ? level : 13;
  return Math.max(MIN_MAPLIBRE_ZOOM, Math.min(MAX_MAPLIBRE_ZOOM, 19 - safeLevel));
};

export const mapLibreZoomToKakaoLevel = (zoom: number) => {
  const safeZoom = Number.isFinite(zoom) ? zoom : 6;
  return Math.max(MIN_LEGACY_LEVEL, Math.min(MAX_LEGACY_LEVEL, Math.round(19 - safeZoom)));
};

export const buildLocalizedLabelExpression = (locale: 'ko' | 'en') =>
  locale === 'en'
    ? ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]
    : ['coalesce', ['get', 'name:ko'], ['get', 'name'], ['get', 'name:nonlatin'], ['get', 'name:latin']];

export const applyMapLanguage = (map: MapLibreMapInstance, locale: 'ko' | 'en') => {
  const style = map.getStyle?.();
  if (!style?.layers) return;

  const labelExpression = buildLocalizedLabelExpression(locale);

  for (const layer of style.layers) {
    if (layer.type !== 'symbol') continue;
    const textField = layer.layout?.['text-field'];
    if (!textField) continue;

    const serialized = JSON.stringify(textField);
    if (
      serialized.includes('name:nonlatin') ||
      serialized.includes('name:latin') ||
      serialized.includes('name_en') ||
      serialized.includes('name:ko')
    ) {
      try {
        map.setLayoutProperty(layer.id, 'text-field', labelExpression);
      } catch {
        // Ignore transient style reload errors.
      }
    }
  }
};

export interface PixelClusterBucket<T> {
  lat: number;
  lng: number;
  items: T[];
}

export const clusterPointsByPixelGrid = <T extends { lat: number; lng: number }>(
  items: T[],
  project: (lngLat: [number, number]) => { x: number; y: number },
  gridSizePx = 64
): PixelClusterBucket<T>[] => {
  const buckets = new Map<string, { sumLat: number; sumLng: number; items: T[] }>();

  for (const item of items) {
    const pt = project([item.lng, item.lat]);
    const cellX = Math.floor(pt.x / gridSizePx);
    const cellY = Math.floor(pt.y / gridSizePx);
    const key = `${cellX}:${cellY}`;
    const existing = buckets.get(key);

    if (existing) {
      existing.sumLat += item.lat;
      existing.sumLng += item.lng;
      existing.items.push(item);
    } else {
      buckets.set(key, { sumLat: item.lat, sumLng: item.lng, items: [item] });
    }
  }

  return Array.from(buckets.values(), bucket => ({
    lat: bucket.sumLat / bucket.items.length,
    lng: bucket.sumLng / bucket.items.length,
    items: bucket.items,
  }));
};

interface LoaderOptions {
  timeoutMs?: number;
}

let sdkPromise: Promise<MapLibreApi> | null = null;

const isMapLibreReady = () =>
  typeof window !== 'undefined' &&
  Boolean(window.maplibregl) &&
  typeof window.maplibregl?.Map === 'function';

const getTimeoutMs = (timeoutMs?: number) =>
  typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS;

const ensureStylesheet = () => {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  if (document.getElementById(MAPLIBRE_STYLE_ID)) return;

  const link = document.createElement('link');
  link.id = MAPLIBRE_STYLE_ID;
  link.rel = 'stylesheet';
  link.href = MAPLIBRE_STYLE_HREF;
  link.integrity = MAPLIBRE_STYLE_SRI;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
};

const removeSdkScript = () => {
  if (typeof document === 'undefined') return;
  const script = document.getElementById(MAPLIBRE_SCRIPT_ID);
  if (script) {
    script.remove();
  }
};

const loadScript = (timeoutMs: number) =>
  new Promise<void>((resolve, reject) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      reject(new MapLibreSdkError('sdk-error'));
      return;
    }

    let script = document.getElementById(MAPLIBRE_SCRIPT_ID) as HTMLScriptElement | null;

    if (!script) {
      script = document.createElement('script');
      script.id = MAPLIBRE_SCRIPT_ID;
      script.src = MAPLIBRE_SCRIPT_SRC;
      script.integrity = MAPLIBRE_SCRIPT_SRI;
      script.crossOrigin = 'anonymous';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      script?.removeEventListener('load', handleLoad);
      script?.removeEventListener('error', handleError);
      reject(new MapLibreSdkError('timeout'));
    }, timeoutMs);

    const settle = (error?: MapLibreSdkError) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      script?.removeEventListener('load', handleLoad);
      script?.removeEventListener('error', handleError);
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    };

    const handleLoad = () => settle();
    const handleError = () => settle(new MapLibreSdkError('network'));

    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
  });

const loadSdk = async (timeoutMs: number): Promise<MapLibreApi> => {
  ensureStylesheet();

  if (isMapLibreReady() && window.maplibregl) {
    return window.maplibregl;
  }

  await loadScript(timeoutMs);

  if (!isMapLibreReady() || !window.maplibregl) {
    throw new MapLibreSdkError('sdk-error');
  }

  return window.maplibregl;
};

export const loadMapLibreSdk = (options: LoaderOptions = {}) => {
  if (sdkPromise) {
    return sdkPromise;
  }

  sdkPromise = loadSdk(getTimeoutMs(options.timeoutMs)).catch(error => {
    sdkPromise = null;
    removeSdkScript();
    throw error instanceof MapLibreSdkError ? error : new MapLibreSdkError('sdk-error', error);
  });

  return sdkPromise;
};

export const resetMapLibreSdk = () => {
  sdkPromise = null;
  removeSdkScript();
};

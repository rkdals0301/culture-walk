import { expect, test as base, type Page } from '@playwright/test';

const APP_ORIGIN = 'http://127.0.0.1:3005';
const TRANSPARENT_GIF = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
  'base64'
);
const IGNORED_BROWSER_CONSOLE_ERRORS = [
  'Viewport argument key "interactive-widget" not recognized and ignored.',
];

const installMapLibreMock = async (page: Page) => {
  await page.addInitScript(() => {
    const listenerStore = new WeakMap<object, globalThis.Map<string, Set<() => void>>>();

    const getListeners = (target: object, type: string) => {
      let targetListeners = listenerStore.get(target);
      if (!targetListeners) {
        targetListeners = new globalThis.Map();
        listenerStore.set(target, targetListeners);
      }

      let listeners = targetListeners.get(type);
      if (!listeners) {
        listeners = new Set();
        targetListeners.set(type, listeners);
      }
      return listeners;
    };

    const emit = (target: object, type: string) => {
      const targetListeners = listenerStore.get(target);
      targetListeners?.get(type)?.forEach(listener => listener());
    };

    class MockLngLatBounds {
      private readonly points: Array<[number, number]> = [];

      extend(point: [number, number]) {
        this.points.push(point);
        return this;
      }

      getSouthWest() {
        if (this.points.length === 0) return { lat: 33, lng: 124 };
        return {
          lat: Math.min(...this.points.map(point => point[1])),
          lng: Math.min(...this.points.map(point => point[0])),
        };
      }

      getNorthEast() {
        if (this.points.length === 0) return { lat: 39.8, lng: 132 };
        return {
          lat: Math.max(...this.points.map(point => point[1])),
          lng: Math.max(...this.points.map(point => point[0])),
        };
      }
    }

    class MockMap {
      readonly container: HTMLElement;
      private center: { lat: number; lng: number };
      private zoom: number;
      private bounds = new MockLngLatBounds();

      constructor(options: { container: HTMLElement; center: [number, number]; zoom: number }) {
        this.container = options.container;
        this.center = { lng: options.center[0], lat: options.center[1] };
        this.zoom = options.zoom;
        this.syncDebugState();
      }

      private syncDebugState() {
        this.container.dataset.e2eMapLevel = String(Math.max(1, Math.min(14, Math.round(19 - this.zoom))));
        this.container.dataset.e2eMapLat = String(this.center.lat);
        this.container.dataset.e2eMapLng = String(this.center.lng);
      }

      getCenter() {
        return this.center;
      }

      setCenter(center: [number, number]) {
        this.center = { lng: center[0], lat: center[1] };
        this.syncDebugState();
        queueMicrotask(() => emit(this, 'moveend'));
      }

      getZoom() {
        return this.zoom;
      }

      setZoom(zoom: number) {
        this.zoom = zoom;
        this.syncDebugState();
        queueMicrotask(() => {
          emit(this, 'zoomend');
          emit(this, 'moveend');
        });
      }

      easeTo(options: { center?: [number, number]; zoom?: number }) {
        if (options.center) {
          this.center = { lng: options.center[0], lat: options.center[1] };
        }
        if (typeof options.zoom === 'number') {
          this.zoom = options.zoom;
        }
        this.syncDebugState();
        queueMicrotask(() => {
          emit(this, 'zoomend');
          emit(this, 'moveend');
        });
      }

      getBounds() {
        return this.bounds;
      }

      project(lngLat: [number, number]) {
        return { x: (lngLat[0] - 124) * 100, y: (39.8 - lngLat[1]) * 100 };
      }

      resize() {}

      setStyle() {
        queueMicrotask(() => emit(this, 'style.load'));
      }

      getStyle() {
        return { layers: [] };
      }

      setLayoutProperty() {}

      on(type: string, handler: () => void) {
        getListeners(this, type).add(handler);
        if (type === 'moveend') {
          window.setTimeout(handler, 0);
        }
      }

      off(type: string, handler: () => void) {
        listenerStore.get(this)?.get(type)?.delete(handler);
      }

      remove() {}
    }

    class MockMarker {
      private readonly element: HTMLElement;

      constructor(options?: { element?: HTMLElement }) {
        this.element = options?.element ?? document.createElement('div');
      }

      setLngLat() {
        return this;
      }

      addTo(map: MockMap) {
        // MapLibre positions markers through a class, so an inline `position` on the element
        // overrides it there too. Keep it a class here so such a regression stays visible.
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('.maplibregl-marker { position: absolute; left: 50%; top: 50%; }');
        if (!document.adoptedStyleSheets.some(item => item.cssRules[0]?.cssText.startsWith('.maplibregl-marker'))) {
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        }
        this.element.classList.add('maplibregl-marker');
        map.container.appendChild(this.element);
        return this;
      }

      remove() {
        this.element.remove();
      }

      getElement() {
        return this.element;
      }
    }

    (window as unknown as { maplibregl: unknown }).maplibregl = {
      Map: MockMap,
      Marker: MockMarker,
      LngLatBounds: MockLngLatBounds,
    };
  });
};

type AppFixtures = {
  appDiagnostics: void;
};

export const test = base.extend<AppFixtures>({
  appDiagnostics: [
    async ({ page }, use) => {
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      const requestFailures: string[] = [];
      const responseFailures: string[] = [];

      await installMapLibreMock(page);
      await page.route('**/_next/image?**', route =>
        route.fulfill({
          status: 200,
          contentType: 'image/gif',
          body: TRANSPARENT_GIF,
          headers: { 'Cache-Control': 'public, max-age=3600' },
        })
      );

      page.on('pageerror', error => pageErrors.push(error.message));
      page.on('console', message => {
        if (message.text().startsWith('Failed to load resource:')) return;
        if (
          message.type() === 'error' &&
          !IGNORED_BROWSER_CONSOLE_ERRORS.includes(message.text())
        ) {
          consoleErrors.push(message.text());
        }
      });
      page.on('requestfailed', request => {
        const failure = request.failure();
        if (!failure) return;
        if (failure.errorText.includes('ERR_ABORTED') || failure.errorText.includes('NS_BINDING_ABORTED')) return;

        const url = new URL(request.url());
        if (url.origin === APP_ORIGIN) requestFailures.push(`${request.method()} ${url.pathname}: ${failure.errorText}`);
      });
      page.on('response', response => {
        const url = new URL(response.url());
        if (url.origin !== APP_ORIGIN || response.status() < 400) return;
        responseFailures.push(`${response.request().method()} ${url.pathname}: HTTP ${response.status()}`);
      });

      await use();

      expect(pageErrors, `Unexpected page errors:\n${pageErrors.join('\n')}`).toEqual([]);
      expect(consoleErrors, `Unexpected console errors:\n${consoleErrors.join('\n')}`).toEqual([]);
      expect(requestFailures, `Unexpected same-origin request failures:\n${requestFailures.join('\n')}`).toEqual([]);
      expect(responseFailures, `Unexpected same-origin HTTP errors:\n${responseFailures.join('\n')}`).toEqual([]);
    },
    { auto: true },
  ],
});

export const waitForAppHydration = async (page: Page) => {
  await expect(page.locator('html')).toHaveAttribute('data-app-hydrated', 'true', { timeout: 10_000 });
};

export const gotoApp = async (page: Page, url: string) => {
  const response = await page.goto(url, { waitUntil: 'commit' });
  await waitForAppHydration(page);
  return response;
};

/** Phones keep the area, date and type pickers of the list behind one button. */
export const openFeedPicker = async (page: Page, name: string) => {
  const picker = page.getByRole('button', { name, exact: true });
  if (!(await picker.isVisible())) {
    await page.getByRole('button', { name: /^(검색 필터|Search filters)$/ }).click();
  }
  await picker.click();
};

/** Leaves the phone filter sheet, if one is open. */
export const closeFeedPickers = async (page: Page) => {
  const done = page.getByRole('button', { name: /^(완료|Done)$/ });
  if (await done.isVisible()) await done.click();
};

export { expect };

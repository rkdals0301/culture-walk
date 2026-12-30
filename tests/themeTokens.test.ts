import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import assert from 'node:assert/strict';
import test from 'node:test';

const foundationStylesPath = fileURLToPath(new URL('../src/styles/_foundation.scss', import.meta.url));
const componentStylesPath = fileURLToPath(new URL('../src/styles/_components.scss', import.meta.url));
const mapViewPath = fileURLToPath(new URL('../src/components/Map/MapView.tsx', import.meta.url));

const readThemeStyles = async () => {
  const [foundation, components] = await Promise.all([
    readFile(foundationStylesPath, 'utf8'),
    readFile(componentStylesPath, 'utf8'),
  ]);
  return `${foundation}\n${components}`;
};

const readToken = (source: string, token: string) => {
  const value = source.match(new RegExp(`${token}:\\s*(#[0-9a-f]{6});`, 'i'))?.[1];
  assert.ok(value, `Expected ${token} to use a six-digit hex color`);
  return value;
};

const relativeLuminance = (hex: string) => {
  const channels = [0, 2, 4].map(index => parseInt(hex.slice(index + 1, index + 3), 16) / 255);
  const linearChannels = channels.map(channel =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  );

  return linearChannels.reduce((total, channel, index) => total + [0.2126, 0.7152, 0.0722][index] * channel, 0);
};

const contrastRatio = (foreground: string, background: string) => {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
};

test('disabled text remains readable against disabled surfaces in both themes', async () => {
  const source = await readThemeStyles();
  const lightTheme = source.slice(source.indexOf(':root {'), source.indexOf('\n  .dark {'));
  const darkTheme = source.slice(source.indexOf('.dark {'));

  assert.ok(
    contrastRatio(
      readToken(lightTheme, '--color-text-disabled'),
      readToken(lightTheme, '--color-interactive-disabled')
    ) >= 4.5
  );
  assert.ok(
    contrastRatio(
      readToken(darkTheme, '--color-text-disabled'),
      readToken(darkTheme, '--color-interactive-disabled')
    ) >= 4.5
  );
});

test('tertiary text remains readable against the page surfaces in both themes', async () => {
  const source = await readThemeStyles();
  const lightTheme = source.slice(source.indexOf(':root {'), source.indexOf('\n  .dark {'));
  const darkTheme = source.slice(source.indexOf('.dark {'));

  assert.ok(
    contrastRatio(readToken(lightTheme, '--color-text-tertiary'), readToken(lightTheme, '--color-bg-primary')) >= 4.5
  );
  assert.ok(
    contrastRatio(
      readToken(lightTheme, '--color-text-tertiary'),
      readToken(lightTheme, '--color-surface-primary')
    ) >= 4.5
  );
  assert.ok(
    contrastRatio(readToken(darkTheme, '--color-text-tertiary'), readToken(darkTheme, '--color-bg-primary')) >= 4.5
  );
  assert.ok(
    contrastRatio(
      readToken(darkTheme, '--color-text-tertiary'),
      readToken(darkTheme, '--color-surface-primary')
    ) >= 4.5
  );
});

test('brand text and controls meet AA contrast in both themes', async () => {
  const source = await readThemeStyles();
  const lightTheme = source.slice(source.indexOf(':root {'), source.indexOf('\n  .dark {'));
  const darkTheme = source.slice(source.indexOf('.dark {'));

  for (const theme of [lightTheme, darkTheme]) {
    assert.ok(
      contrastRatio(readToken(theme, '--color-brand-on-primary'), readToken(theme, '--color-brand-primary')) >= 4.5
    );
    assert.ok(
      contrastRatio(readToken(theme, '--color-brand-primary'), readToken(theme, '--color-brand-subtle')) >= 4.5
    );
    assert.ok(
      contrastRatio(readToken(theme, '--color-brand-primary'), readToken(theme, '--color-surface-chip')) >= 4.5
    );
  }
});

test('dark mode uses native dark map style instead of dimming the map canvas with CSS filters', async () => {
  const [styles, mapView, mapInstanceHook] = await Promise.all([
    readThemeStyles(),
    readFile(mapViewPath, 'utf8'),
    readFile(fileURLToPath(new URL('../src/hooks/useMapLibreInstance.ts', import.meta.url)), 'utf8'),
  ]);

  assert.match(mapView, /className='map-canvas size-full'/);
  assert.doesNotMatch(styles, /\.dark \.map-canvas\s*\{[\s\S]*?filter:/);
  assert.match(mapInstanceHook, /getOpenFreeMapStyleUrl/);
});

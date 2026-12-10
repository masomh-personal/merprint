import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface BundledFontSpec {
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  file: string;
}

const BUNDLED_FONTS: readonly BundledFontSpec[] = [
  { family: 'Baloo 2', weight: 500, style: 'normal', file: 'baloo-2-500.woff2' },
  { family: 'Baloo 2', weight: 700, style: 'normal', file: 'baloo-2-700.woff2' },
  { family: 'JetBrains Mono', weight: 600, style: 'normal', file: 'jetbrains-mono-600.woff2' },
];

export const FONT_LOAD_DESCRIPTORS = [
  '500 16px "Baloo 2"',
  '700 16px "Baloo 2"',
  '600 14px "JetBrains Mono"',
] as const;

let cachedFontCss: string | undefined;

/**
 * Resolve the directory containing bundled OFL WOFF2 font assets.
 * Works identically from `src/` (Vitest/ts) and `dist/` (built package).
 */
export function resolveFontsDir(): string {
  return fileURLToPath(new URL('../assets/fonts', import.meta.url));
}

/**
 * Return cached `@font-face` CSS embedding all bundled WOFF2 fonts as base64 data URIs.
 */
export function getEmbeddedFontsCss(): string {
  if (cachedFontCss !== undefined) {
    return cachedFontCss;
  }

  const fontsDir = resolveFontsDir();
  const blocks = BUNDLED_FONTS.map((spec) => {
    const filePath = path.join(fontsDir, spec.file);
    const data = fs.readFileSync(filePath).toString('base64');
    return `@font-face {
  font-family: '${spec.family}';
  font-style: ${spec.style};
  font-weight: ${spec.weight};
  font-display: block;
  src: url('data:font/woff2;base64,${data}') format('woff2');
}`;
  });

  cachedFontCss = blocks.join('\n');
  return cachedFontCss;
}

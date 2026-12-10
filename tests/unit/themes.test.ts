import { describe, expect, it } from 'vitest';
import { getEmbeddedFontsCss } from '../../src/fonts.js';
import { getTheme, isThemeName, THEME_NAMES } from '../../src/themes.js';

describe('themes', () => {
  it('defines blueprint, minimal, and dark themes', () => {
    expect(THEME_NAMES).toEqual(['blueprint', 'minimal', 'dark']);
    expect(isThemeName('blueprint')).toBe(true);
    expect(isThemeName('unknown')).toBe(false);
  });

  it('enforces Mermaid 11 CSS and opaque node color invariants across all themes', () => {
    for (const name of THEME_NAMES) {
      const theme = getTheme(name);
      // Never set height: 100% on foreignObject div
      expect(theme.css).not.toMatch(/foreignObject\s+div[^}]*height\s*:\s*100%/i);

      // Every semantic node fill must be an opaque 6-digit hex color
      for (const style of Object.values(theme.semanticClasses)) {
        expect(style.fill).toMatch(/^#[0-9a-f]{6}$/i);
        expect(style.stroke).toMatch(/^#[0-9a-f]{6}$/i);
        expect(style.text).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });
});

describe('fonts', () => {
  it('embeds bundled WOFF2 fonts as base64 data URIs and caches the result', () => {
    const css1 = getEmbeddedFontsCss();
    const css2 = getEmbeddedFontsCss();
    expect(css1).toBe(css2);
    expect(css1).toContain("font-family: 'Baloo 2'");
    expect(css1).toContain('font-weight: 500');
    expect(css1).toContain('font-weight: 700');
    expect(css1).toContain("font-family: 'JetBrains Mono'");
    expect(css1).toContain('font-weight: 600');
    expect(css1).toContain('data:font/woff2;base64,');
  });
});

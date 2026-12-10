import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRenderer } from '../../src/index.js';
import type { Renderer } from '../../src/types.js';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const FIXTURES_DIR = fileURLToPath(new URL('../fixtures', import.meta.url));

describe('Playwright rendering integration', () => {
  let renderer: Renderer;

  beforeAll(async () => {
    renderer = await createRenderer();
  });

  afterAll(async () => {
    if (renderer) {
      await renderer.close();
    }
  });

  it('renders multi-flow Markdown with legend, header, footer, and 2x Retina dimensions', async () => {
    const markdown = fs.readFileSync(path.join(FIXTURES_DIR, 'multi-flow.md'), 'utf8');
    const result = await renderer.renderMarkdown(markdown, {
      theme: 'blueprint',
      width: 1000,
      scale: 2,
      header: 'Payment Architecture',
      subtitle: 'Offline 2x Retina test',
      footer: 'merprint integration test',
      legend: true,
    });

    expect(result.buffer.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
    expect(result.buffer.length).toBeGreaterThan(10_000);
    expect(result.flowCount).toBe(2);
    expect(result.scale).toBe(2);
    // Panel width is 1000px + 48px horizontal frame padding = 1048px CSS -> ~2096px at 2x
    expect(result.width).toBeGreaterThanOrEqual(2000);
    expect(result.height).toBeGreaterThan(800);
  });

  it('reuses the same renderer for single Mermaid (.mmd) dark theme and HTML cards', async () => {
    const mmd = fs.readFileSync(path.join(FIXTURES_DIR, 'single.mmd'), 'utf8');
    const mmdResult = await renderer.renderMermaid(mmd, {
      theme: 'dark',
      title: 'Pipeline',
      width: 900,
      scale: 2,
      legend: true,
    });

    expect(mmdResult.buffer.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
    expect(mmdResult.flowCount).toBe(1);
    expect(mmdResult.width).toBeGreaterThanOrEqual(1800);

    const html = fs.readFileSync(path.join(FIXTURES_DIR, 'card.html'), 'utf8');
    const htmlResult = await renderer.renderHtml(html, {
      width: 800,
      scale: 2,
    });

    expect(htmlResult.buffer.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
    expect(htmlResult.flowCount).toBe(0);
    // #panel is 640px CSS -> ~1280px at 2x
    expect(htmlResult.width).toBeGreaterThanOrEqual(1200);
    expect(htmlResult.height).toBeGreaterThan(100);
  });
});

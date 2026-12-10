import { chromium, type Browser } from 'playwright-core';
import { discoverBrowser, getLaunchArgs } from './browser.js';
import { FONT_LOAD_DESCRIPTORS, getEmbeddedFontsCss } from './fonts.js';
import { extractFlows } from './markdown.js';
import { injectSemanticClassDefs, resolveMermaidBundlePath } from './mermaid.js';
import { buildDocument, injectFontsIntoHtml } from './template.js';
import { getTheme } from './themes.js';
import type {
  BaseRenderOptions,
  CreateRendererOptions,
  FlowBlock,
  Renderer,
  RenderHtmlOptions,
  RenderMarkdownOptions,
  RenderMermaidOptions,
  RenderResult,
  SemanticStyle,
} from './types.js';

const DEFAULT_WIDTH = 1200;
const DEFAULT_SCALE = 2;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPngDimensions(buffer: Buffer): { width: number; height: number } {
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Rendered output is not a valid PNG image.');
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function validateNumericOptions(width: number, scale: number): void {
  if (!Number.isFinite(width) || width < 200 || width > 10_000) {
    throw new Error(`Invalid width: ${width}. Expected a number between 200 and 10000.`);
  }
  if (!Number.isFinite(scale) || scale <= 0 || scale > 6) {
    throw new Error(`Invalid scale: ${scale}. Expected a number between 0 and 6.`);
  }
}

interface MermaidGlobal {
  initialize: (config: Record<string, unknown>) => void;
  run: (options: { querySelector: string }) => Promise<void>;
}

async function renderFlowBlocks(
  browser: Browser,
  flows: FlowBlock[],
  options: BaseRenderOptions = {},
): Promise<RenderResult> {
  if (flows.length === 0) {
    throw new Error('No Mermaid diagrams found to render.');
  }

  const width = options.width ?? DEFAULT_WIDTH;
  const scale = options.scale ?? DEFAULT_SCALE;
  validateNumericOptions(width, scale);

  const theme = getTheme(options.theme ?? 'blueprint');
  const fontsCss = getEmbeddedFontsCss();
  const preparedCodes = flows.map((flow) => injectSemanticClassDefs(flow.code, theme));

  const html = buildDocument({
    flows,
    theme,
    fontsCss,
    width,
    header: options.header,
    subtitle: options.subtitle,
    footer: options.footer,
  });

  const context = await browser.newContext({
    viewport: { width: Math.max(Math.ceil(width) + 160, 1400), height: 900 },
    deviceScaleFactor: scale,
  });

  try {
    const page = await context.newPage();

    // Enforce 100% offline execution: abort any external network request
    await page.route('**/*', (route) => route.abort());

    await page.setContent(html, { waitUntil: 'load' });
    await page.addScriptTag({ path: resolveMermaidBundlePath() });

    // Ensure bundled WOFF2 fonts are loaded before Mermaid measures text boxes
    await page.evaluate(async (descriptors: readonly string[]) => {
      await Promise.all(descriptors.map((desc) => document.fonts.load(desc)));
      await document.fonts.ready;
    }, FONT_LOAD_DESCRIPTORS);

    // Initialize Mermaid 11, inject diagram source via textContent, render, and run post-render passes
    await page.evaluate(
      async ({
        codes,
        mermaidThemeVariables,
        semanticClasses,
        showLegend,
      }: {
        codes: string[];
        mermaidThemeVariables: Record<string, string | number | boolean>;
        semanticClasses: Record<string, SemanticStyle>;
        showLegend: boolean;
      }) => {
        const mermaid = (window as unknown as { mermaid?: MermaidGlobal }).mermaid;
        if (!mermaid) {
          throw new Error('Mermaid bundle failed to load in page.');
        }

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: mermaidThemeVariables,
          flowchart: {
            htmlLabels: true,
            curve: 'basis',
            padding: 16,
            nodeSpacing: 44,
            rankSpacing: 52,
            useMaxWidth: false,
          },
          sequence: { useMaxWidth: false },
          er: { useMaxWidth: false },
          class: { useMaxWidth: false },
          state: { useMaxWidth: false },
        });

        const containers = Array.from(document.querySelectorAll<HTMLElement>('.mermaid'));
        containers.forEach((el, idx) => {
          el.textContent = codes[idx] ?? '';
        });

        await mermaid.run({ querySelector: '.mermaid' });

        // 1. Shared multi-SVG scale lock
        const svgs = Array.from(document.querySelectorAll<SVGSVGElement>('.mermaid svg'));
        const measurements = svgs.map((svg) => {
          const vb = svg.viewBox?.baseVal;
          const rect = svg.getBoundingClientRect();
          const naturalWidth = vb && vb.width > 0 ? vb.width : rect.width;
          const naturalHeight = vb && vb.height > 0 ? vb.height : rect.height;
          const body = svg.closest<HTMLElement>('.flow-card-body');
          let availableWidth = naturalWidth;
          if (body) {
            const style = getComputedStyle(body);
            const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
            availableWidth = Math.max(100, body.clientWidth - padX);
          }
          return { svg, naturalWidth, naturalHeight, availableWidth };
        });

        if (measurements.length > 0) {
          const maxSvgWidth = Math.max(...measurements.map((m) => m.naturalWidth));
          const minAvailableWidth = Math.min(...measurements.map((m) => m.availableWidth));
          const sharedScale =
            maxSvgWidth > 0 ? Math.min(1, minAvailableWidth / maxSvgWidth) : 1;

          for (const m of measurements) {
            if (m.naturalWidth > 0 && m.naturalHeight > 0) {
              m.svg.style.width = `${m.naturalWidth * sharedScale}px`;
              m.svg.style.height = `${m.naturalHeight * sharedScale}px`;
              m.svg.style.maxWidth = 'none';
            }
          }
        }

        // Wait 2 animation frames for layout to settle after scale lock
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );

        // 2. Post-scale screen-space label centering (guarded to flowcharts)
        const semanticClassNames = Object.keys(semanticClasses);

        for (const svg of svgs) {
          const isFlow =
            svg.classList.contains('flowchart') || Boolean(svg.querySelector('g.nodes'));
          if (!isFlow) {
            continue;
          }

          const svgRect = svg.getBoundingClientRect();
          const vb = svg.viewBox?.baseVal;
          const scaleX = vb && vb.width > 0 ? svgRect.width / vb.width : 1;
          const scaleY = vb && vb.height > 0 ? svgRect.height / vb.height : 1;
          if (scaleX <= 0 || scaleY <= 0) {
            continue;
          }

          const nodes = Array.from(svg.querySelectorAll<SVGGElement>('g.node'));
          for (const node of nodes) {
            const shape = node.querySelector<SVGGeometryElement>(
              'rect.basic, polygon.label-container, circle.basic, ellipse.basic, path.basic, rect, polygon',
            );
            const label = node.querySelector<SVGGElement>('g.label');
            if (!shape || !label) {
              continue;
            }

            const shapeRect = shape.getBoundingClientRect();
            const labelRect = label.getBoundingClientRect();
            if (
              shapeRect.width === 0 ||
              shapeRect.height === 0 ||
              labelRect.width === 0 ||
              labelRect.height === 0
            ) {
              continue;
            }

            const shapeCenterX = shapeRect.left + shapeRect.width / 2;
            const shapeCenterY = shapeRect.top + shapeRect.height / 2;
            const labelCenterX = labelRect.left + labelRect.width / 2;
            const labelCenterY = labelRect.top + labelRect.height / 2;

            const dxScreen = shapeCenterX - labelCenterX;
            const dyScreen = shapeCenterY - labelCenterY;

            // Only apply subtle centering corrections (avoid disturbing complex shapes)
            if (
              (Math.abs(dxScreen) > 0.5 || Math.abs(dyScreen) > 0.5) &&
              Math.abs(dxScreen) < shapeRect.width * 0.35 &&
              Math.abs(dyScreen) < shapeRect.height * 0.35
            ) {
              const currentTransform = label.getAttribute('transform') ?? '';
              const match = currentTransform.match(
                /translate\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?\s*\)/,
              );
              const curX = match?.[1] ? parseFloat(match[1]) : 0;
              const curY = match?.[2] ? parseFloat(match[2]) : 0;
              const nextX = curX + dxScreen / scaleX;
              const nextY = curY + dyScreen / scaleY;

              if (match) {
                label.setAttribute(
                  'transform',
                  currentTransform.replace(
                    /translate\(\s*[-\d.]+(?:[\s,]+[-\d.]+)?\s*\)/,
                    `translate(${nextX.toFixed(2)}, ${nextY.toFixed(2)})`,
                  ),
                );
              } else {
                label.setAttribute(
                  'transform',
                  `${currentTransform} translate(${nextX.toFixed(2)}, ${nextY.toFixed(2)})`.trim(),
                );
              }
            }
          }

          // 3. Post-render diamond auto-styling for unstyled 4-point <polygon> decision nodes
          const decisionStyle = semanticClasses.decision;
          if (decisionStyle) {
            for (const node of nodes) {
              const hasSemanticClass = semanticClassNames.some((cls) =>
                node.classList.contains(cls),
              );
              if (hasSemanticClass) {
                continue;
              }

              const polygon = node.querySelector<SVGPolygonElement>('polygon');
              if (!polygon) {
                continue;
              }

              // Skip nodes with explicit inline fill overrides
              if (polygon.style.fill && polygon.style.fill.length > 0) {
                continue;
              }

              const pointsAttr = (polygon.getAttribute('points') ?? '').trim();
              const pairs = pointsAttr.split(/\s+/).filter(Boolean);
              if (pairs.length !== 4) {
                continue;
              }

              polygon.style.fill = decisionStyle.fill;
              polygon.style.stroke = decisionStyle.stroke;
              polygon.style.strokeWidth = `${decisionStyle.strokeWidth ?? 1.75}px`;

              const textEls = Array.from(
                node.querySelectorAll<HTMLElement | SVGElement>('span, p, div, text, tspan'),
              );
              for (const textEl of textEls) {
                textEl.style.color = decisionStyle.text;
                textEl.style.fill = decisionStyle.text;
              }

              node.classList.add('decision');
            }
          }
        }

        // 4. DOM-driven legend population
        if (showLegend) {
          const present = new Set<string>();
          const allNodes = Array.from(
            document.querySelectorAll<SVGGElement>('.mermaid svg g.node'),
          );
          for (const node of allNodes) {
            for (const cls of semanticClassNames) {
              if (node.classList.contains(cls)) {
                present.add(cls);
              }
            }
          }

          const legendEl = document.getElementById('legend');
          if (legendEl && present.size > 0) {
            const heading = document.createElement('span');
            heading.className = 'legend-heading';
            heading.textContent = 'Legend';
            legendEl.appendChild(heading);

            for (const cls of semanticClassNames) {
              if (!present.has(cls)) {
                continue;
              }
              const style = semanticClasses[cls];
              if (!style) {
                continue;
              }

              const item = document.createElement('span');
              item.className = 'legend-item';

              const swatch = document.createElement('span');
              swatch.className =
                cls === 'decision' ? 'legend-swatch legend-swatch--diamond' : 'legend-swatch';
              swatch.style.backgroundColor = style.fill;
              swatch.style.borderColor = style.stroke;
              if (style.strokeDasharray) {
                swatch.style.borderStyle = 'dashed';
              }

              const label = document.createElement('span');
              label.textContent = style.label;

              item.appendChild(swatch);
              item.appendChild(label);
              legendEl.appendChild(item);
            }

            legendEl.classList.add('is-visible');
          }
        }

        // Final animation frame before screenshot capture
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      },
      {
        codes: preparedCodes,
        mermaidThemeVariables: theme.mermaidThemeVariables,
        semanticClasses: theme.semanticClasses,
        showLegend: Boolean(options.legend),
      },
    );

    const frame = page.locator('#frame');
    const buffer = await frame.screenshot({
      type: 'png',
      omitBackground: true,
    });

    const { width: pxWidth, height: pxHeight } = readPngDimensions(buffer);
    return {
      buffer,
      width: pxWidth,
      height: pxHeight,
      scale,
      flowCount: flows.length,
    };
  } finally {
    await context.close();
  }
}

async function renderHtmlWithBrowser(
  browser: Browser,
  html: string,
  options: RenderHtmlOptions = {},
): Promise<RenderResult> {
  const width = options.width ?? DEFAULT_WIDTH;
  const scale = options.scale ?? DEFAULT_SCALE;
  validateNumericOptions(width, scale);

  const injectFonts = options.injectFonts ?? true;
  const omitBackground = options.omitBackground ?? true;
  const documentHtml = injectFonts ? injectFontsIntoHtml(html, getEmbeddedFontsCss()) : html;

  const context = await browser.newContext({
    viewport: { width: Math.ceil(width), height: 900 },
    deviceScaleFactor: scale,
  });

  try {
    const page = await context.newPage();
    await page.route('**/*', (route) => route.abort());
    await page.setContent(documentHtml, { waitUntil: 'load' });

    await page.evaluate(
      async ({ descriptors, loadBundled }: { descriptors: readonly string[]; loadBundled: boolean }) => {
        if (loadBundled) {
          await Promise.all(descriptors.map((desc) => document.fonts.load(desc)));
        }
        await document.fonts.ready;
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      },
      { descriptors: FONT_LOAD_DESCRIPTORS, loadBundled: injectFonts },
    );

    let targetSelector: string;
    if (options.selector) {
      const count = await page.locator(options.selector).count();
      if (count === 0) {
        throw new Error(`Selector "${options.selector}" did not match any element in the HTML document.`);
      }
      targetSelector = options.selector;
    } else {
      const panelCount = await page.locator('#panel').count();
      targetSelector = panelCount > 0 ? '#panel' : 'body';
    }

    const buffer = await page.locator(targetSelector).first().screenshot({
      type: 'png',
      omitBackground,
    });

    const { width: pxWidth, height: pxHeight } = readPngDimensions(buffer);
    return {
      buffer,
      width: pxWidth,
      height: pxHeight,
      scale,
      flowCount: 0,
    };
  } finally {
    await context.close();
  }
}

/**
 * Create a reusable Playwright-backed renderer instance for rendering multiple
 * diagrams without relaunching Chromium on every call.
 */
export async function createRenderer(options: CreateRendererOptions = {}): Promise<Renderer> {
  const executablePath = discoverBrowser({ chromePath: options.chromePath });
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: getLaunchArgs(),
  });

  let closed = false;

  const ensureOpen = (): void => {
    if (closed) {
      throw new Error('Renderer has already been closed.');
    }
  };

  const close = async (): Promise<void> => {
    if (closed) {
      return;
    }
    closed = true;
    await browser.close();
  };

  return {
    async renderMarkdown(markdown: string, renderOptions?: RenderMarkdownOptions): Promise<RenderResult> {
      ensureOpen();
      const flows = extractFlows(markdown);
      if (flows.length === 0) {
        throw new Error('No ```mermaid code blocks found in Markdown input.');
      }
      return renderFlowBlocks(browser, flows, renderOptions);
    },

    async renderMermaid(code: string, renderOptions?: RenderMermaidOptions): Promise<RenderResult> {
      ensureOpen();
      const trimmed = code.trim();
      if (trimmed.length === 0) {
        throw new Error('Mermaid input is empty.');
      }
      const flows: FlowBlock[] = [{ title: renderOptions?.title, code: trimmed, index: 0 }];
      return renderFlowBlocks(browser, flows, renderOptions);
    },

    async renderHtml(html: string, renderOptions?: RenderHtmlOptions): Promise<RenderResult> {
      ensureOpen();
      return renderHtmlWithBrowser(browser, html, renderOptions);
    },

    close,

    async [Symbol.asyncDispose](): Promise<void> {
      await close();
    },
  };
}

/**
 * Render all fenced `mermaid` blocks from a Markdown string into a single 2x Retina PNG.
 */
export async function renderMarkdown(
  markdown: string,
  options?: RenderMarkdownOptions,
): Promise<RenderResult> {
  const renderer = await createRenderer({ chromePath: options?.chromePath });
  try {
    return await renderer.renderMarkdown(markdown, options);
  } finally {
    await renderer.close();
  }
}

/**
 * Render a single Mermaid diagram string into a 2x Retina PNG.
 */
export async function renderMermaid(
  code: string,
  options?: RenderMermaidOptions,
): Promise<RenderResult> {
  const renderer = await createRenderer({ chromePath: options?.chromePath });
  try {
    return await renderer.renderMermaid(code, options);
  } finally {
    await renderer.close();
  }
}

/**
 * Render an HTML document or card into a 2x Retina PNG with bundled fonts injected.
 */
export async function renderHtml(
  html: string,
  options?: RenderHtmlOptions,
): Promise<RenderResult> {
  const renderer = await createRenderer({ chromePath: options?.chromePath });
  try {
    return await renderer.renderHtml(html, options);
  } finally {
    await renderer.close();
  }
}

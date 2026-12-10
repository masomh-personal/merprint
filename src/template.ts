import type { FlowBlock, ThemeDefinition } from './types.js';

export interface DocumentTemplateOptions {
  flows: FlowBlock[];
  theme: ThemeDefinition;
  fontsCss: string;
  width: number;
  header?: string;
  subtitle?: string;
  footer?: string;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Build a self-contained HTML document containing bundled fonts, theme styles,
 * optional header/subtitle/footer, stacked flow cards, and a legend placeholder.
 * Diagram source code is intentionally assigned via `textContent` in the page
 * rather than interpolated as raw HTML.
 */
export function buildDocument(options: DocumentTemplateOptions): string {
  const { flows, theme, fontsCss, width, header, subtitle, footer } = options;

  const headerHtml =
    header || subtitle
      ? `<header class="doc-header">
${header ? `  <h1 class="doc-title">${escapeHtml(header)}</h1>` : ''}
${subtitle ? `  <p class="doc-subtitle">${escapeHtml(subtitle)}</p>` : ''}
</header>`
      : '';

  const showBadges = flows.length > 1;
  const cardsHtml = flows
    .map((flow, idx) => {
      const badge = String(idx + 1).padStart(2, '0');
      const cardHeader = flow.title
        ? `<div class="flow-card-header">
  ${showBadges ? `<span class="flow-card-badge">${badge}</span>` : ''}
  <h2 class="flow-card-title">${escapeHtml(flow.title)}</h2>
</div>`
        : '';

      return `<section class="flow-card">
${cardHeader}
  <div class="flow-card-body">
    <div class="mermaid" data-flow-index="${idx}"></div>
  </div>
</section>`;
    })
    .join('\n');

  const footerHtml = footer
    ? `<footer class="doc-footer"><span>${escapeHtml(footer)}</span></footer>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
:root {
  --merprint-width: ${Math.round(width)}px;
}
${fontsCss}
${theme.css}
</style>
</head>
<body>
  <div id="frame">
    <main id="panel">
      ${headerHtml}
      <div class="flows-stack">
        ${cardsHtml}
      </div>
      <div id="legend" class="doc-legend" aria-label="Legend"></div>
      ${footerHtml}
    </main>
  </div>
</body>
</html>`;
}

/**
 * Inject bundled `@font-face` CSS into an arbitrary HTML document for `renderHtml`.
 */
export function injectFontsIntoHtml(html: string, fontsCss: string): string {
  const styleTag = `<style data-merprint-fonts>\n${fontsCss}\n</style>`;
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${styleTag}\n</head>`);
  }
  if (/<body\b[^>]*>/i.test(html)) {
    return html.replace(/<body\b[^>]*>/i, (match) => `${styleTag}\n${match}`);
  }
  return `${styleTag}\n${html}`;
}

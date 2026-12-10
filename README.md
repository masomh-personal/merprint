# merprint

**100% offline** Node 22+ ESM TypeScript CLI and programmatic library that renders Markdown Mermaid blocks, `.mmd` files, stdin, and HTML cards into crisp **2x Retina PNGs** via Playwright + Mermaid 11.

- **Zero network calls**: Bundled Mermaid 11 + OFL WOFF2 fonts (`Baloo 2`, `JetBrains Mono`) embedded as base64 data URIs, with all external requests aborted.
- **Multi-flow Markdown**: Extracts all ```` ```mermaid ```` fences and their `##` / `###` headings into stacked cards with a shared multi-SVG scale lock.
- **Print-ready polish**: Post-scale screen-space label centering, automatic semantic `classDef` styling + diamond decision highlighting, DOM-driven `--legend`, and transparent-margin 2x PNG capture.
- **No browser bloat on install**: Uses `playwright-core` and auto-discovers `CHROME_PATH`, Playwright cache, or system Chrome/Chromium/Brave/Edge across macOS, Linux, and Windows.

## Quickstart

```bash
# Install
npm install -g merprint
# (Optional, only if Chrome/Chromium is not already installed)
npx playwright-core install chromium

# Render a Markdown file containing one or more ```mermaid blocks
merprint docs/architecture.md --header "System Flows" --legend

# Render a single .mmd diagram with the dark theme
merprint flow.mmd -o flow.png --theme dark --title "Auth Pipeline"

# Pipe from stdin and write PNG to stdout
cat flow.mmd | merprint - -o - > flow.png

# Render an HTML card with bundled fonts
merprint card.html -o card.png --selector "#panel"
```

## CLI Options

| Flag | Default | Description |
| --- | --- | --- |
| `<input>` | stdin when piped | Input file (`.md`, `.mmd`, `.html`) or `-` for stdin |
| `-o, --output <path>` | `<input-basename>.png` (or `-` for stdin) | Output PNG file path, or `-` for stdout |
| `--type <md\|mmd\|html>` | auto-detected | Force input format |
| `--theme <name>` | `blueprint` | Theme preset: `blueprint`, `minimal`, `dark` |
| `--width <px>` | `1200` | Panel CSS width in pixels |
| `--scale <factor>` | `2` | Device scale factor for Retina output |
| `--header <text>` | — | Top document header title |
| `--subtitle <text>` | — | Subtitle below header |
| `--title <text>` | — | Card title for single `.mmd` diagrams |
| `--legend` | `false` | Show semantic node legend when matching classes exist |
| `--footer <text>` | — | Footer text at the bottom of the panel |
| `--selector <css>` | `#panel` (fallback `body`) | Target element selector in HTML mode |
| `--chrome-path <path>` | auto-discovered | Explicit Chrome/Chromium executable path |

## Programmatic API

```ts
import fs from 'node:fs';
import { createRenderer, renderMarkdown, renderMermaid, renderHtml } from 'merprint';

// One-shot rendering
const result = await renderMarkdown(markdown, {
  theme: 'blueprint',
  width: 1200,
  scale: 2,
  header: 'Payment Architecture',
  legend: true,
});
fs.writeFileSync('payments.png', result.buffer);

// Reuse a single Chromium instance across multiple renders
await using renderer = await createRenderer();
const a = await renderer.renderMermaid('flowchart LR\n  A([User]):::user --> B[API]:::service', {
  theme: 'dark',
  title: 'Request Path',
});
const b = await renderer.renderHtml('<div id="panel"><h1>Release v0.1.0</h1></div>');
```

## Themes & Semantic Classes

`merprint` ships with three built-in themes:

- **`blueprint`** (default) — Subtle engineering grid on soft slate paper with cobalt accents.
- **`minimal`** — Editorial white canvas with hairline neutral borders.
- **`dark`** — Deep slate studio canvas with luminous high-contrast nodes.

For `flowchart` and `graph` diagrams, semantic `classDef` presets are injected automatically (without overwriting any `classDef` you define yourself):

`user` · `service` · `store` · `external` · `decision` · `success` · `warn` · `danger`

Unstyled 4-point diamond decision nodes (`{Condition?}`) are also automatically styled with the `decision` palette and included when `--legend` is enabled.

## Before vs After

<!-- Placeholder for side-by-side comparison screenshot -->
_Coming soon: side-by-side comparison of default Mermaid export vs `merprint` 2x Retina blueprint output._

## Browser Discovery

`merprint` resolves Chrome/Chromium in this order:

1. `--chrome-path` / `chromePath` option
2. `CHROME_PATH` environment variable
3. Playwright cache (`PLAYWRIGHT_BROWSERS_PATH` or OS default `ms-playwright` directory, newest Chromium revision first)
4. Standard system paths for Google Chrome, Chromium, Brave, and Microsoft Edge

## License

MIT — see [LICENSE](./LICENSE). Bundled WOFF2 fonts (`Baloo 2` and `JetBrains Mono`) are licensed under the SIL Open Font License 1.1 (see `assets/fonts/`).

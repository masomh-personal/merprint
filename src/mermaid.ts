import { createRequire } from 'node:module';
import type { SemanticClassName, SemanticStyle, ThemeDefinition } from './types.js';
import { normalizeLineEndings } from './markdown.js';

const require = createRequire(import.meta.url);

const FLOWCHART_HEADER_RE = /^(?:flowchart|graph)(?:\s+(?:TB|TD|BT|RL|LR))?(?:\s|$)/i;
const CLASSDEF_RE = /^\s*classDef\s+([A-Za-z0-9_-]+)\s+/gm;

/**
 * Determine whether a Mermaid diagram source is a `flowchart` or `graph` diagram.
 * Skips optional YAML frontmatter, blank lines, and `%%` comments/directives.
 */
export function isFlowchart(code: string): boolean {
  const lines = normalizeLineEndings(code).split('\n');
  let i = 0;

  if (lines[0]?.trim() === '---') {
    i = 1;
    while (i < lines.length && lines[i]?.trim() !== '---') {
      i += 1;
    }
    i += 1;
  }

  for (; i < lines.length; i += 1) {
    const trimmed = lines[i]?.trim() ?? '';
    if (trimmed.length === 0 || trimmed.startsWith('%%')) {
      continue;
    }
    return FLOWCHART_HEADER_RE.test(trimmed);
  }

  return false;
}

/**
 * Inject semantic `classDef` declarations for `flowchart`/`graph` diagrams
 * without overwriting any `classDef` already declared by the user.
 * Non-flowchart diagrams are returned untouched.
 */
export function injectSemanticClassDefs(code: string, theme: ThemeDefinition): string {
  const normalized = normalizeLineEndings(code);
  if (!isFlowchart(normalized)) {
    return normalized;
  }

  const existing = new Set<string>();
  for (const match of normalized.matchAll(CLASSDEF_RE)) {
    const name = match[1];
    if (name) {
      existing.add(name);
    }
  }

  const additions: string[] = [];
  const entries = Object.entries(theme.semanticClasses) as [SemanticClassName, SemanticStyle][];
  for (const [className, style] of entries) {
    if (existing.has(className)) {
      continue;
    }
    const parts = [
      `fill:${style.fill}`,
      `stroke:${style.stroke}`,
      `color:${style.text}`,
      `stroke-width:${style.strokeWidth ?? 1.75}px`,
    ];
    if (style.strokeDasharray) {
      parts.push(`stroke-dasharray:${style.strokeDasharray}`);
    }
    additions.push(`  classDef ${className} ${parts.join(',')}`);
  }

  if (additions.length === 0) {
    return normalized;
  }

  return `${normalized.trimEnd()}\n${additions.join('\n')}\n`;
}

let cachedMermaidPath: string | undefined;

/**
 * Resolve the absolute filesystem path to the locally installed `mermaid.min.js` bundle.
 */
export function resolveMermaidBundlePath(): string {
  if (!cachedMermaidPath) {
    cachedMermaidPath = require.resolve('mermaid/dist/mermaid.min.js');
  }
  return cachedMermaidPath;
}

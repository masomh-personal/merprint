import path from 'node:path';
import type { FlowBlock, InputType } from './types.js';

const MERMAID_KEYWORDS = [
  'flowchart',
  'graph',
  'sequenceDiagram',
  'classDiagram',
  'stateDiagram',
  'erDiagram',
  'gantt',
  'pie',
  'journey',
  'gitGraph',
  'mindmap',
  'timeline',
  'quadrantChart',
  'requirementDiagram',
  'C4Context',
  'C4Container',
  'C4Component',
  'C4Dynamic',
  'C4Deployment',
  'sankey-beta',
  'xychart-beta',
  'block-beta',
  'packet-beta',
  'kanban',
  'architecture-beta',
  'zenuml',
  'radar-beta',
  'treemap-beta',
];

const MERMAID_START_RE = new RegExp(`^(?:${MERMAID_KEYWORDS.join('|')})(?:\\s|$|-)`, 'i');
const HTML_START_RE = /^<(?:!doctype|html|head|body|style|div|section|main|article)\b/i;
const MERMAID_FENCE_PRESENT_RE = /^[ \t]*(?:`{3,}|~{3,})[ \t]*mermaid\b/im;

/**
 * Normalize CRLF and CR line endings to LF.
 */
export function normalizeLineEndings(input: string): string {
  return input.replace(/\r\n?/g, '\n');
}

/**
 * Extract fenced `mermaid` code blocks from Markdown along with their
 * preceding `##` or `###` heading (if present).
 */
export function extractFlows(markdown: string): FlowBlock[] {
  const lines = normalizeLineEndings(markdown).split('\n');
  const flows: FlowBlock[] = [];

  let pendingHeading: string | undefined;
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let isMermaidFence = false;
  let buffer: string[] = [];

  for (const line of lines) {
    if (!inFence) {
      const fenceMatch = line.match(/^[ \t]*(`{3,}|~{3,})(.*)$/);
      if (fenceMatch) {
        const marker = fenceMatch[1] ?? '';
        const info = (fenceMatch[2] ?? '').trim();
        inFence = true;
        fenceChar = marker[0] ?? '`';
        fenceLen = marker.length;
        isMermaidFence = /^mermaid(?:\s|$)/i.test(info);
        buffer = [];
        continue;
      }

      const headingMatch = line.match(/^[ \t]*#{2,3}[ \t]+(.+?)[ \t]*#*[ \t]*$/);
      if (headingMatch) {
        const headingText = (headingMatch[1] ?? '').trim();
        if (headingText.length > 0) {
          pendingHeading = headingText;
        }
      }
    } else {
      const closeRe = new RegExp(`^[ \\t]*${fenceChar}{${fenceLen},}[ \\t]*$`);
      if (closeRe.test(line)) {
        if (isMermaidFence) {
          const code = buffer.join('\n').trim();
          if (code.length > 0) {
            flows.push({
              title: pendingHeading,
              code,
              index: flows.length,
            });
            pendingHeading = undefined;
          }
        }
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
        isMermaidFence = false;
        buffer = [];
      } else if (isMermaidFence) {
        buffer.push(line);
      }
    }
  }

  return flows;
}

/**
 * Detect whether input content represents Markdown (`md`), raw Mermaid (`mmd`), or HTML (`html`).
 */
export function detectInputType(content: string, filename?: string): InputType {
  if (filename && filename !== '-') {
    const ext = path.extname(filename).toLowerCase();
    if (ext === '.md' || ext === '.markdown' || ext === '.mdx') {
      return 'md';
    }
    if (ext === '.mmd' || ext === '.mermaid') {
      return 'mmd';
    }
    if (ext === '.html' || ext === '.htm') {
      return 'html';
    }
  }

  const normalized = normalizeLineEndings(content).trim();
  if (normalized.length === 0) {
    return 'mmd';
  }

  if (HTML_START_RE.test(normalized)) {
    return 'html';
  }

  if (MERMAID_FENCE_PRESENT_RE.test(normalized)) {
    return 'md';
  }

  const firstMeaningfulLine = findFirstDiagramLine(normalized);
  if (firstMeaningfulLine && MERMAID_START_RE.test(firstMeaningfulLine)) {
    return 'mmd';
  }

  if (/^#{1,6}\s+\S/m.test(normalized)) {
    return 'md';
  }

  return 'mmd';
}

function findFirstDiagramLine(content: string): string | undefined {
  const lines = content.split('\n');
  let i = 0;

  // Skip optional YAML frontmatter
  if (lines[0]?.trim() === '---') {
    i = 1;
    while (i < lines.length && lines[i]?.trim() !== '---') {
      i += 1;
    }
    i += 1;
  }

  for (; i < lines.length; i += 1) {
    const trimmed = lines[i]?.trim() ?? '';
    if (trimmed.length === 0) {
      continue;
    }
    if (trimmed.startsWith('%%')) {
      continue;
    }
    return trimmed;
  }

  return undefined;
}

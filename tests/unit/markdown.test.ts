import { describe, expect, it } from 'vitest';
import { detectInputType, extractFlows, normalizeLineEndings } from '../../src/markdown.js';

describe('normalizeLineEndings', () => {
  it('normalizes CRLF and CR to LF', () => {
    expect(normalizeLineEndings('a\r\nb\rc\n')).toBe('a\nb\nc\n');
  });
});

describe('extractFlows', () => {
  it('extracts multiple mermaid blocks with their preceding ## and ### headings', () => {
    const md = [
      '# Architecture Overview',
      '',
      '## Request Flow',
      'Some prose before the diagram.',
      '```mermaid',
      'flowchart LR',
      '  A[Client] --> B[API]',
      '```',
      '',
      '### Retry Sequence',
      '```mermaid',
      'sequenceDiagram',
      '  API->>DB: Query',
      '```',
    ].join('\n');

    const flows = extractFlows(md);
    expect(flows).toHaveLength(2);
    expect(flows[0]).toEqual({
      title: 'Request Flow',
      code: 'flowchart LR\n  A[Client] --> B[API]',
      index: 0,
    });
    expect(flows[1]).toEqual({
      title: 'Retry Sequence',
      code: 'sequenceDiagram\n  API->>DB: Query',
      index: 1,
    });
  });

  it('ignores non-mermaid fenced blocks and headings inside code fences', () => {
    const md = [
      '```markdown',
      '## Fake Heading Inside Fence',
      '```',
      '## Real Heading',
      '```ts',
      'const x = 1;',
      '```',
      '```mermaid',
      'graph TD',
      '  A --> B',
      '```',
    ].join('\n');

    const flows = extractFlows(md);
    expect(flows).toHaveLength(1);
    expect(flows[0]?.title).toBe('Real Heading');
    expect(flows[0]?.code).toBe('graph TD\n  A --> B');
  });

  it('handles Windows CRLF line endings and tilde fences', () => {
    const md = '## Windows Flow\r\n~~~mermaid\r\nflowchart TD\r\n  A --> B\r\n~~~\r\n';
    const flows = extractFlows(md);
    expect(flows).toHaveLength(1);
    expect(flows[0]?.title).toBe('Windows Flow');
    expect(flows[0]?.code).toBe('flowchart TD\n  A --> B');
  });

  it('skips empty mermaid fences and does not duplicate headings across consecutive fences', () => {
    const md = [
      '## Shared Heading',
      '```mermaid',
      '   ',
      '```',
      '```mermaid',
      'flowchart LR',
      '  A --> B',
      '```',
      '```mermaid',
      'flowchart LR',
      '  C --> D',
      '```',
    ].join('\n');

    const flows = extractFlows(md);
    expect(flows).toHaveLength(2);
    expect(flows[0]?.title).toBe('Shared Heading');
    expect(flows[1]?.title).toBeUndefined();
  });
});

describe('detectInputType', () => {
  it('uses filename extension when available', () => {
    expect(detectInputType('anything', 'doc.md')).toBe('md');
    expect(detectInputType('anything', 'diagram.mmd')).toBe('mmd');
    expect(detectInputType('anything', 'card.html')).toBe('html');
  });

  it('auto-detects content for stdin or extensionless files', () => {
    expect(detectInputType('<!DOCTYPE html><html><body>Hi</body></html>', '-')).toBe('html');
    expect(detectInputType('<div id="panel">Card</div>', '-')).toBe('html');
    expect(detectInputType('## Flow\n```mermaid\nflowchart LR\n  A --> B\n```', '-')).toBe('md');
    expect(detectInputType('flowchart LR\n  A --> B', '-')).toBe('mmd');
    expect(detectInputType('%% comment\nsequenceDiagram\n  A->>B: hi', '-')).toBe('mmd');
  });
});

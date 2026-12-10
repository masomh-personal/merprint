import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  injectSemanticClassDefs,
  isFlowchart,
  resolveMermaidBundlePath,
} from '../../src/mermaid.js';
import { getTheme } from '../../src/themes.js';

describe('isFlowchart', () => {
  it('recognizes flowchart and graph declarations with comments and frontmatter', () => {
    expect(isFlowchart('flowchart LR\n  A --> B')).toBe(true);
    expect(isFlowchart('graph TD\n  A --> B')).toBe(true);
    expect(isFlowchart('%% comment\n%%{init: {}}%%\nflowchart TB\n  A --> B')).toBe(true);
    expect(isFlowchart('---\ntitle: Demo\n---\nflowchart LR\n  A --> B')).toBe(true);
  });

  it('returns false for non-flowchart diagrams', () => {
    expect(isFlowchart('sequenceDiagram\n  A->>B: Ping')).toBe(false);
    expect(isFlowchart('erDiagram\n  USER ||--o{ ORDER : places')).toBe(false);
    expect(isFlowchart('classDiagram\n  class Animal')).toBe(false);
    expect(isFlowchart('stateDiagram-v2\n  [*] --> Active')).toBe(false);
  });
});

describe('injectSemanticClassDefs', () => {
  const theme = getTheme('blueprint');

  it('injects semantic classDefs into flowcharts', () => {
    const result = injectSemanticClassDefs('flowchart LR\n  A[Client]:::user --> B[API]:::service', theme);
    expect(result).toContain('classDef user ');
    expect(result).toContain('classDef service ');
    expect(result).toContain('classDef decision ');
  });

  it('preserves user-defined classDefs without overriding them', () => {
    const input = [
      'flowchart LR',
      '  A[Client]:::user --> B[API]:::service',
      '  classDef user fill:#111111,stroke:#222222,color:#ffffff',
    ].join('\n');

    const result = injectSemanticClassDefs(input, theme);
    const userMatches = result.match(/classDef\s+user\b/g);
    expect(userMatches).toHaveLength(1);
    expect(result).toContain('fill:#111111');
    expect(result).toContain('classDef service ');
  });

  it('leaves non-flowchart diagrams completely untouched', () => {
    const seq = 'sequenceDiagram\n  Alice->>Bob: Hello';
    expect(injectSemanticClassDefs(seq, theme)).toBe(seq);

    const er = 'erDiagram\n  USER ||--o{ ORDER : places';
    expect(injectSemanticClassDefs(er, theme)).toBe(er);
  });
});

describe('resolveMermaidBundlePath', () => {
  it('resolves the locally installed mermaid.min.js file', () => {
    const bundlePath = resolveMermaidBundlePath();
    expect(bundlePath).toMatch(/mermaid\.min\.js$/);
    expect(fs.existsSync(bundlePath)).toBe(true);
  });
});

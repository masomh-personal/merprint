import type { SemanticClassName, SemanticStyle, ThemeDefinition, ThemeName } from './types.js';

const FONT_SANS = '"Baloo 2", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

interface ThemePalette {
  panelBg: string;
  panelBorder: string;
  panelShadow: string;
  gridLine: string;
  cardBg: string;
  cardBorder: string;
  cardHeaderBg: string;
  headingText: string;
  subtitleText: string;
  bodyText: string;
  mutedText: string;
  accent: string;
  accentSoft: string;
  edgeLine: string;
  edgeLabelBg: string;
  clusterBg: string;
  clusterBorder: string;
  defaultNodeFill: string;
  defaultNodeStroke: string;
  defaultNodeText: string;
  legendBg: string;
  legendBorder: string;
  footerBorder: string;
}

function buildThemeCss(p: ThemePalette): string {
  return `
*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  background: transparent;
  color: ${p.bodyText};
  font-family: ${FONT_SANS};
  -webkit-font-smoothing: antialiased;
  text-rendering: geometricPrecision;
}

#frame {
  display: inline-block;
  padding: 24px;
  background: transparent;
}

#panel {
  width: var(--merprint-width, 1200px);
  background-color: ${p.panelBg};
  background-image:
    linear-gradient(to right, ${p.gridLine} 1px, transparent 1px),
    linear-gradient(to bottom, ${p.gridLine} 1px, transparent 1px);
  background-size: 28px 28px;
  border: 1.5px solid ${p.panelBorder};
  border-radius: 18px;
  box-shadow: ${p.panelShadow};
  padding: 28px 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.doc-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-bottom: 14px;
  border-bottom: 1.5px solid ${p.panelBorder};
}

.doc-title {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.015em;
  color: ${p.headingText};
}

.doc-subtitle {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  line-height: 1.45;
  color: ${p.subtitleText};
}

.flows-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.flow-card {
  background: ${p.cardBg};
  border: 1.25px solid ${p.cardBorder};
  border-radius: 14px;
  overflow: hidden;
}

.flow-card-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 18px;
  background: ${p.cardHeaderBg};
  border-bottom: 1px solid ${p.cardBorder};
}

.flow-card-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 7px;
  border-radius: 999px;
  background: ${p.accentSoft};
  color: ${p.accent};
  font-family: ${FONT_MONO};
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}

.flow-card-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.25;
  color: ${p.headingText};
}

.flow-card-body {
  padding: 22px 20px;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: visible;
}

.mermaid {
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}

.mermaid svg {
  display: block;
  max-width: 100%;
  height: auto;
  overflow: visible;
  font-family: ${FONT_SANS};
}

/* Mermaid 11 foreignObject safety: never set height: 100% on foreignObject div */
.mermaid svg foreignObject {
  overflow: visible;
}

.mermaid svg foreignObject div {
  font-family: ${FONT_SANS};
  font-weight: 500;
  line-height: 1.3;
  text-align: center;
}

.mermaid svg .nodeLabel,
.mermaid svg .label {
  font-family: ${FONT_SANS};
  font-weight: 500;
}

.mermaid svg .edgeLabel {
  font-family: ${FONT_MONO};
  font-size: 12px;
  font-weight: 600;
}

.mermaid svg .edgeLabel rect,
.mermaid svg .labelBkg {
  fill: ${p.edgeLabelBg};
  background-color: ${p.edgeLabelBg};
  rx: 5px;
  ry: 5px;
}

.mermaid svg .cluster rect {
  fill: ${p.clusterBg};
  stroke: ${p.clusterBorder};
  stroke-width: 1.5px;
  rx: 10px;
  ry: 10px;
}

.mermaid svg .cluster-label {
  font-family: ${FONT_SANS};
  font-weight: 700;
  fill: ${p.headingText};
  color: ${p.headingText};
}

.doc-legend {
  display: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  padding: 12px 16px;
  background: ${p.legendBg};
  border: 1px solid ${p.legendBorder};
  border-radius: 10px;
}

.doc-legend.is-visible {
  display: flex;
}

.legend-heading {
  font-family: ${FONT_MONO};
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: ${p.mutedText};
  margin-right: 4px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 500;
  color: ${p.bodyText};
}

.legend-swatch {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  border: 2px solid transparent;
  flex-shrink: 0;
}

.legend-swatch--diamond {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  transform: rotate(45deg);
}

.doc-footer {
  padding-top: 12px;
  border-top: 1px solid ${p.footerBorder};
  font-family: ${FONT_MONO};
  font-size: 12px;
  font-weight: 600;
  color: ${p.mutedText};
  display: flex;
  justify-content: space-between;
  align-items: center;
}
`;
}

function buildMermaidThemeVariables(
  p: ThemePalette,
  darkMode: boolean,
): Record<string, string | number | boolean> {
  return {
    darkMode,
    background: p.cardBg,
    fontFamily: FONT_SANS,
    fontSize: '15px',
    primaryColor: p.defaultNodeFill,
    primaryBorderColor: p.defaultNodeStroke,
    primaryTextColor: p.defaultNodeText,
    secondaryColor: p.clusterBg,
    secondaryBorderColor: p.clusterBorder,
    secondaryTextColor: p.headingText,
    tertiaryColor: p.cardHeaderBg,
    tertiaryBorderColor: p.cardBorder,
    tertiaryTextColor: p.bodyText,
    lineColor: p.edgeLine,
    textColor: p.bodyText,
    mainBkg: p.defaultNodeFill,
    nodeBorder: p.defaultNodeStroke,
    clusterBkg: p.clusterBg,
    clusterBorder: p.clusterBorder,
    edgeLabelBackground: p.edgeLabelBg,
    actorBkg: p.defaultNodeFill,
    actorBorder: p.defaultNodeStroke,
    actorTextColor: p.defaultNodeText,
    actorLineColor: p.edgeLine,
    signalColor: p.edgeLine,
    signalTextColor: p.bodyText,
    labelBoxBkgColor: p.edgeLabelBg,
    labelBoxBorderColor: p.cardBorder,
    labelTextColor: p.bodyText,
    noteBkgColor: p.clusterBg,
    noteBorderColor: p.clusterBorder,
    noteTextColor: p.headingText,
  };
}

const BLUEPRINT_PALETTE: ThemePalette = {
  panelBg: '#f8fafc',
  panelBorder: '#cbd5e1',
  panelShadow: '0 14px 36px rgba(15, 23, 42, 0.10), 0 2px 6px rgba(15, 23, 42, 0.06)',
  gridLine: 'rgba(148, 163, 184, 0.14)',
  cardBg: '#ffffff',
  cardBorder: '#dbe4f0',
  cardHeaderBg: '#f1f5f9',
  headingText: '#0f172a',
  subtitleText: '#475569',
  bodyText: '#1e293b',
  mutedText: '#64748b',
  accent: '#1d4ed8',
  accentSoft: '#dbeafe',
  edgeLine: '#475569',
  edgeLabelBg: '#f1f5f9',
  clusterBg: '#f1f5f9',
  clusterBorder: '#94a3b8',
  defaultNodeFill: '#eff6ff',
  defaultNodeStroke: '#3b82f6',
  defaultNodeText: '#0f172a',
  legendBg: '#ffffff',
  legendBorder: '#dbe4f0',
  footerBorder: '#e2e8f0',
};

const BLUEPRINT_SEMANTIC: Record<SemanticClassName, SemanticStyle> = {
  user: { fill: '#dbeafe', stroke: '#2563eb', text: '#1e3a8a', label: 'User / Client' },
  service: { fill: '#ede9fe', stroke: '#7c3aed', text: '#4c1d95', label: 'Service / API' },
  store: { fill: '#dcfce7', stroke: '#16a34a', text: '#14532d', label: 'Data Store' },
  external: {
    fill: '#f1f5f9',
    stroke: '#64748b',
    text: '#334155',
    label: 'External',
    strokeDasharray: '5 3',
  },
  decision: { fill: '#fef3c7', stroke: '#d97706', text: '#78350f', label: 'Decision' },
  success: { fill: '#d1fae5', stroke: '#059669', text: '#064e3b', label: 'Success' },
  warn: { fill: '#ffedd5', stroke: '#ea580c', text: '#7c2d12', label: 'Warning' },
  danger: { fill: '#fee2e2', stroke: '#dc2626', text: '#7f1d1d', label: 'Error / Alert' },
};

const MINIMAL_PALETTE: ThemePalette = {
  panelBg: '#ffffff',
  panelBorder: '#e2e8f0',
  panelShadow: '0 10px 28px rgba(15, 23, 42, 0.06), 0 1px 3px rgba(15, 23, 42, 0.04)',
  gridLine: 'transparent',
  cardBg: '#ffffff',
  cardBorder: '#e5e7eb',
  cardHeaderBg: '#fafafa',
  headingText: '#111827',
  subtitleText: '#6b7280',
  bodyText: '#1f2937',
  mutedText: '#6b7280',
  accent: '#111827',
  accentSoft: '#f3f4f6',
  edgeLine: '#6b7280',
  edgeLabelBg: '#f9fafb',
  clusterBg: '#f9fafb',
  clusterBorder: '#d1d5db',
  defaultNodeFill: '#f9fafb',
  defaultNodeStroke: '#374151',
  defaultNodeText: '#111827',
  legendBg: '#fafafa',
  legendBorder: '#e5e7eb',
  footerBorder: '#e5e7eb',
};

const MINIMAL_SEMANTIC: Record<SemanticClassName, SemanticStyle> = {
  user: { fill: '#f3f4f6', stroke: '#374151', text: '#111827', label: 'User / Client' },
  service: { fill: '#eef2ff', stroke: '#4f46e5', text: '#1e1b4b', label: 'Service / API' },
  store: { fill: '#ecfdf5', stroke: '#059669', text: '#064e3b', label: 'Data Store' },
  external: {
    fill: '#f9fafb',
    stroke: '#6b7280',
    text: '#374151',
    label: 'External',
    strokeDasharray: '5 3',
  },
  decision: { fill: '#fffbeb', stroke: '#b45309', text: '#78350f', label: 'Decision' },
  success: { fill: '#ecfdf5', stroke: '#047857', text: '#064e3b', label: 'Success' },
  warn: { fill: '#fff7ed', stroke: '#c2410c', text: '#7c2d12', label: 'Warning' },
  danger: { fill: '#fef2f2', stroke: '#b91c1c', text: '#7f1d1d', label: 'Error / Alert' },
};

const DARK_PALETTE: ThemePalette = {
  panelBg: '#0f172a',
  panelBorder: '#334155',
  panelShadow: '0 18px 44px rgba(2, 6, 23, 0.55), 0 2px 8px rgba(2, 6, 23, 0.35)',
  gridLine: 'rgba(148, 163, 184, 0.08)',
  cardBg: '#1e293b',
  cardBorder: '#334155',
  cardHeaderBg: '#162032',
  headingText: '#f8fafc',
  subtitleText: '#94a3b8',
  bodyText: '#e2e8f0',
  mutedText: '#94a3b8',
  accent: '#60a5fa',
  accentSoft: '#1e3a5f',
  edgeLine: '#94a3b8',
  edgeLabelBg: '#162032',
  clusterBg: '#162032',
  clusterBorder: '#475569',
  defaultNodeFill: '#1e3a5f',
  defaultNodeStroke: '#60a5fa',
  defaultNodeText: '#f8fafc',
  legendBg: '#162032',
  legendBorder: '#334155',
  footerBorder: '#334155',
};

const DARK_SEMANTIC: Record<SemanticClassName, SemanticStyle> = {
  user: { fill: '#1e3a8a', stroke: '#60a5fa', text: '#eff6ff', label: 'User / Client' },
  service: { fill: '#3b1f6e', stroke: '#a78bfa', text: '#f5f3ff', label: 'Service / API' },
  store: { fill: '#14532d', stroke: '#4ade80', text: '#f0fdf4', label: 'Data Store' },
  external: {
    fill: '#1e293b',
    stroke: '#94a3b8',
    text: '#e2e8f0',
    label: 'External',
    strokeDasharray: '5 3',
  },
  decision: { fill: '#78350f', stroke: '#fbbf24', text: '#fef3c7', label: 'Decision' },
  success: { fill: '#064e3b', stroke: '#34d399', text: '#ecfdf5', label: 'Success' },
  warn: { fill: '#7c2d12', stroke: '#fb923c', text: '#ffedd5', label: 'Warning' },
  danger: { fill: '#7f1d1d', stroke: '#f87171', text: '#fee2e2', label: 'Error / Alert' },
};

export const THEMES: Record<ThemeName, ThemeDefinition> = {
  blueprint: {
    name: 'blueprint',
    mermaidThemeVariables: buildMermaidThemeVariables(BLUEPRINT_PALETTE, false),
    semanticClasses: BLUEPRINT_SEMANTIC,
    css: buildThemeCss(BLUEPRINT_PALETTE),
  },
  minimal: {
    name: 'minimal',
    mermaidThemeVariables: buildMermaidThemeVariables(MINIMAL_PALETTE, false),
    semanticClasses: MINIMAL_SEMANTIC,
    css: buildThemeCss(MINIMAL_PALETTE),
  },
  dark: {
    name: 'dark',
    mermaidThemeVariables: buildMermaidThemeVariables(DARK_PALETTE, true),
    semanticClasses: DARK_SEMANTIC,
    css: buildThemeCss(DARK_PALETTE),
  },
};

export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

export function isThemeName(value: string): value is ThemeName {
  return Object.prototype.hasOwnProperty.call(THEMES, value);
}

export function getTheme(name: ThemeName = 'blueprint'): ThemeDefinition {
  return THEMES[name];
}

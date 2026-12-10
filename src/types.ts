export type ThemeName = 'blueprint' | 'minimal' | 'dark';

export type InputType = 'md' | 'mmd' | 'html';

export type SemanticClassName =
  | 'user'
  | 'service'
  | 'store'
  | 'external'
  | 'decision'
  | 'success'
  | 'warn'
  | 'danger';

export interface SemanticStyle {
  fill: string;
  stroke: string;
  text: string;
  label: string;
  strokeWidth?: number;
  strokeDasharray?: string;
}

export interface ThemeDefinition {
  name: ThemeName;
  mermaidThemeVariables: Record<string, string | number | boolean>;
  semanticClasses: Record<SemanticClassName, SemanticStyle>;
  css: string;
}

export interface FlowBlock {
  title?: string;
  code: string;
  index: number;
}

export interface BaseRenderOptions {
  /** Visual theme preset. Defaults to `'blueprint'`. */
  theme?: ThemeName;
  /** Target panel CSS width in pixels. Defaults to `1200`. */
  width?: number;
  /** Device scale factor for Retina output. Defaults to `2`. */
  scale?: number;
  /** Optional top document header title. */
  header?: string;
  /** Optional subtitle displayed below the header. */
  subtitle?: string;
  /** Optional footer text at the bottom of the panel. */
  footer?: string;
  /** Whether to render a semantic node legend when matching classes are present. Defaults to `false`. */
  legend?: boolean;
  /** Explicit path to a Chrome/Chromium executable. */
  chromePath?: string;
}

export type RenderMarkdownOptions = BaseRenderOptions;

export interface RenderMermaidOptions extends BaseRenderOptions {
  /** Optional card title displayed above the diagram. */
  title?: string;
}

export interface RenderHtmlOptions {
  /** Viewport CSS width in pixels. Defaults to `1200`. */
  width?: number;
  /** Device scale factor for Retina output. Defaults to `2`. */
  scale?: number;
  /** CSS selector to capture. Defaults to `'#panel'`, falling back to `'body'`. */
  selector?: string;
  /** Whether to inject bundled WOFF2 `@font-face` rules into the HTML document. Defaults to `true`. */
  injectFonts?: boolean;
  /** Whether to omit the page background for transparent PNG margins. Defaults to `true`. */
  omitBackground?: boolean;
  /** Explicit path to a Chrome/Chromium executable. */
  chromePath?: string;
}

export interface RenderResult {
  buffer: Buffer;
  width: number;
  height: number;
  scale: number;
  flowCount: number;
}

export interface CreateRendererOptions {
  /** Explicit path to a Chrome/Chromium executable. */
  chromePath?: string;
}

export interface Renderer {
  renderMarkdown(markdown: string, options?: RenderMarkdownOptions): Promise<RenderResult>;
  renderMermaid(code: string, options?: RenderMermaidOptions): Promise<RenderResult>;
  renderHtml(html: string, options?: RenderHtmlOptions): Promise<RenderResult>;
  close(): Promise<void>;
  [Symbol.asyncDispose](): Promise<void>;
}

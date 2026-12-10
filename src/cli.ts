import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { detectInputType } from './markdown.js';
import { renderHtml, renderMarkdown, renderMermaid } from './renderer.js';
import { isThemeName, THEME_NAMES } from './themes.js';
import type { InputType, RenderResult, ThemeName } from './types.js';

export interface ParsedCliOptions {
  input: string;
  output: string;
  type?: InputType;
  theme: ThemeName;
  width: number;
  scale: number;
  header?: string;
  subtitle?: string;
  title?: string;
  legend: boolean;
  footer?: string;
  selector?: string;
  chromePath?: string;
  help: boolean;
  version: boolean;
}

const VALID_TYPES = new Set<InputType>(['md', 'mmd', 'html']);

export function formatHelp(): string {
  return `merprint - Render Mermaid diagrams, Markdown blocks, and HTML cards to 2x Retina PNGs

Usage:
  merprint <input> [options]
  cat diagram.mmd | merprint - -o diagram.png

Arguments:
  <input>                 Input file (.md, .mmd, .html) or "-" for stdin

Options:
  -o, --output <path>     Output PNG path, or "-" for stdout (default: <input-basename>.png or stdout for stdin)
      --type <type>       Force input type: md | mmd | html (auto-detected by default)
      --theme <name>      Theme preset: ${THEME_NAMES.join(' | ')} (default: blueprint)
      --width <px>        Panel CSS width in pixels (default: 1200)
      --scale <factor>    Device scale factor for Retina output (default: 2)
      --header <text>     Top document header title
      --subtitle <text>   Subtitle displayed below header
      --title <text>      Card title for single Mermaid (.mmd) diagrams
      --legend            Render semantic node legend when matching classes are present
      --footer <text>     Footer text at bottom of panel
      --selector <css>    CSS selector to capture in HTML mode (default: #panel, fallback: body)
      --chrome-path <p>   Explicit path to Chrome/Chromium executable
  -v, --version           Print version and exit
  -h, --help              Print this help message and exit
`;
}

export function resolveOutputPath(input: string, explicitOutput?: string): string {
  if (explicitOutput !== undefined) {
    return explicitOutput;
  }
  if (input === '-') {
    return '-';
  }
  const parsed = path.parse(input);
  return path.join(parsed.dir, `${parsed.name}.png`);
}

function parsePositiveNumber(raw: string | undefined, flagName: string, fallback: number): number {
  if (raw === undefined) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid ${flagName}: "${raw}". Expected a positive number.`);
  }
  return value;
}

export function parseCliArgs(argv: string[], stdinIsTTY = Boolean(process.stdin.isTTY)): ParsedCliOptions {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      output: { type: 'string', short: 'o' },
      type: { type: 'string' },
      theme: { type: 'string' },
      width: { type: 'string' },
      scale: { type: 'string' },
      header: { type: 'string' },
      subtitle: { type: 'string' },
      title: { type: 'string' },
      legend: { type: 'boolean', default: false },
      footer: { type: 'string' },
      selector: { type: 'string' },
      'chrome-path': { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  });

  if (values.help || values.version) {
    return {
      input: positionals[0] ?? '-',
      output: values.output ?? '-',
      theme: 'blueprint',
      width: 1200,
      scale: 2,
      legend: false,
      help: Boolean(values.help),
      version: Boolean(values.version),
    };
  }

  let input = positionals[0];
  if (!input) {
    if (!stdinIsTTY) {
      input = '-';
    } else {
      throw new Error('Missing input file. Pass a file path or "-" to read from stdin.');
    }
  }

  if (positionals.length > 1) {
    throw new Error(`Unexpected extra positional argument: "${positionals[1]}".`);
  }

  let type: InputType | undefined;
  if (values.type !== undefined) {
    const lower = values.type.toLowerCase() as InputType;
    if (!VALID_TYPES.has(lower)) {
      throw new Error(`Invalid --type "${values.type}". Expected one of: md, mmd, html.`);
    }
    type = lower;
  }

  let theme: ThemeName = 'blueprint';
  if (values.theme !== undefined) {
    if (!isThemeName(values.theme)) {
      throw new Error(
        `Invalid --theme "${values.theme}". Expected one of: ${THEME_NAMES.join(', ')}.`,
      );
    }
    theme = values.theme;
  }

  const width = parsePositiveNumber(values.width, '--width', 1200);
  const scale = parsePositiveNumber(values.scale, '--scale', 2);
  const output = resolveOutputPath(input, values.output);

  return {
    input,
    output,
    type,
    theme,
    width,
    scale,
    header: values.header,
    subtitle: values.subtitle,
    title: values.title,
    legend: Boolean(values.legend),
    footer: values.footer,
    selector: values.selector,
    chromePath: values['chrome-path'],
    help: false,
    version: false,
  };
}

function readPackageVersion(): string {
  const pkgPath = fileURLToPath(new URL('../package.json', import.meta.url));
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string };
  return pkg.version ?? '0.0.0';
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function runCli(argv: string[]): Promise<number> {
  let options: ParsedCliOptions;
  try {
    options = parseCliArgs(argv);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`merprint: ${message}\nRun "merprint --help" for usage.\n`);
    return 1;
  }

  if (options.help) {
    process.stdout.write(formatHelp());
    return 0;
  }

  if (options.version) {
    process.stdout.write(`${readPackageVersion()}\n`);
    return 0;
  }

  try {
    const content =
      options.input === '-'
        ? await readStdin()
        : fs.readFileSync(path.resolve(options.input), 'utf8');

    const inputType = options.type ?? detectInputType(content, options.input);

    let result: RenderResult;
    if (inputType === 'md') {
      result = await renderMarkdown(content, {
        theme: options.theme,
        width: options.width,
        scale: options.scale,
        header: options.header,
        subtitle: options.subtitle,
        footer: options.footer,
        legend: options.legend,
        chromePath: options.chromePath,
      });
    } else if (inputType === 'mmd') {
      result = await renderMermaid(content, {
        theme: options.theme,
        width: options.width,
        scale: options.scale,
        header: options.header,
        subtitle: options.subtitle,
        title: options.title,
        footer: options.footer,
        legend: options.legend,
        chromePath: options.chromePath,
      });
    } else {
      result = await renderHtml(content, {
        width: options.width,
        scale: options.scale,
        selector: options.selector,
        chromePath: options.chromePath,
      });
    }

    if (options.output === '-') {
      process.stdout.write(result.buffer);
    } else {
      const outPath = path.resolve(options.output);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, result.buffer);
      process.stderr.write(
        `merprint: wrote ${options.output} (${result.width}x${result.height}px @ ${result.scale}x)\n`,
      );
    }

    return 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`merprint: ${message}\n`);
    return 1;
  }
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  try {
    return fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMainModule()) {
  runCli(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      process.stderr.write(`merprint: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    },
  );
}

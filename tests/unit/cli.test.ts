import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatHelp, parseCliArgs, resolveOutputPath } from '../../src/cli.js';

describe('resolveOutputPath', () => {
  it('defaults file input to <basename>.png in the same directory', () => {
    expect(resolveOutputPath('docs/flows.md')).toBe(path.join('docs', 'flows.png'));
    expect(resolveOutputPath('diagram.mmd')).toBe('diagram.png');
  });

  it('defaults stdin input to stdout ("-")', () => {
    expect(resolveOutputPath('-')).toBe('-');
  });

  it('respects explicit output path including "-"', () => {
    expect(resolveOutputPath('docs/flows.md', 'out/custom.png')).toBe('out/custom.png');
    expect(resolveOutputPath('docs/flows.md', '-')).toBe('-');
  });
});

describe('parseCliArgs', () => {
  it('parses file input with default options', () => {
    const parsed = parseCliArgs(['diagram.md'], true);
    expect(parsed).toMatchObject({
      input: 'diagram.md',
      output: 'diagram.png',
      theme: 'blueprint',
      width: 1200,
      scale: 2,
      legend: false,
      help: false,
      version: false,
    });
  });

  it('parses all supported flags', () => {
    const parsed = parseCliArgs(
      [
        '-',
        '-o',
        'out.png',
        '--type',
        'mmd',
        '--theme',
        'dark',
        '--width',
        '1000',
        '--scale',
        '3',
        '--header',
        'System Flows',
        '--subtitle',
        'v1.0',
        '--title',
        'Auth',
        '--legend',
        '--footer',
        'Generated offline',
        '--selector',
        '#card',
        '--chrome-path',
        '/usr/bin/chrome',
      ],
      true,
    );

    expect(parsed).toEqual({
      input: '-',
      output: 'out.png',
      type: 'mmd',
      theme: 'dark',
      width: 1000,
      scale: 3,
      header: 'System Flows',
      subtitle: 'v1.0',
      title: 'Auth',
      legend: true,
      footer: 'Generated offline',
      selector: '#card',
      chromePath: '/usr/bin/chrome',
      help: false,
      version: false,
    });
  });

  it('defaults to stdin when no positional argument is given and stdin is piped', () => {
    const parsed = parseCliArgs([], false);
    expect(parsed.input).toBe('-');
    expect(parsed.output).toBe('-');
  });

  it('throws on missing input when stdin is a TTY', () => {
    expect(() => parseCliArgs([], true)).toThrow(/Missing input file/);
  });

  it('supports -o - for writing PNG to stdout', () => {
    const parsed = parseCliArgs(['a.md', '-o', '-'], true);
    expect(parsed.input).toBe('a.md');
    expect(parsed.output).toBe('-');
  });

  it('throws on invalid theme, type, or numeric flags', () => {
    expect(() => parseCliArgs(['a.md', '--theme', 'neon'], true)).toThrow(/Invalid --theme/);
    expect(() => parseCliArgs(['a.md', '--type', 'pdf'], true)).toThrow(/Invalid --type/);
    expect(() => parseCliArgs(['a.md', '--width=-5'], true)).toThrow(/Invalid --width/);
    expect(() => parseCliArgs(['a.md', '--width', '0'], true)).toThrow(/Invalid --width/);
    expect(() => parseCliArgs(['a.md', '--scale', 'abc'], true)).toThrow(/Invalid --scale/);
  });

  it('handles --help and --version cleanly', () => {
    expect(parseCliArgs(['--help'], true).help).toBe(true);
    expect(parseCliArgs(['-v'], true).version).toBe(true);
    expect(formatHelp()).toContain('Usage:');
  });
});

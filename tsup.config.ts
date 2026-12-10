import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: { index: 'src/index.ts' },
    format: ['esm'],
    platform: 'node',
    target: 'node22',
    dts: true,
    sourcemap: true,
    clean: true,
    splitting: false,
    external: ['mermaid', 'playwright-core'],
  },
  {
    entry: { cli: 'src/cli.ts' },
    format: ['esm'],
    platform: 'node',
    target: 'node22',
    dts: false,
    sourcemap: true,
    clean: false,
    splitting: false,
    banner: {
      js: '#!/usr/bin/env node',
    },
    external: ['mermaid', 'playwright-core'],
  },
]);

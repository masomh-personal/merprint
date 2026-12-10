import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface DiscoverBrowserDeps {
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  homeDir?: string;
  existsSync?: (p: string) => boolean;
  readdirSync?: (p: string) => string[];
}

export interface DiscoverBrowserOptions {
  chromePath?: string;
  deps?: DiscoverBrowserDeps;
}

function getPlaywrightCacheDir(
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv,
  homeDir: string,
  pathApi: typeof path.posix | typeof path.win32,
): string {
  const custom = env.PLAYWRIGHT_BROWSERS_PATH?.trim();
  if (custom && custom !== '0') {
    return custom;
  }
  if (platform === 'darwin') {
    return pathApi.join(homeDir, 'Library', 'Caches', 'ms-playwright');
  }
  if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA || pathApi.join(homeDir, 'AppData', 'Local');
    return pathApi.join(localAppData, 'ms-playwright');
  }
  return pathApi.join(homeDir, '.cache', 'ms-playwright');
}

function parseRevision(dirName: string, prefix: string): number {
  const suffix = dirName.slice(prefix.length);
  const parsed = Number.parseInt(suffix, 10);
  return Number.isNaN(parsed) ? -1 : parsed;
}

function findPlaywrightChromium(
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv,
  homeDir: string,
  existsSync: (p: string) => boolean,
  readdirSync: (p: string) => string[],
  pathApi: typeof path.posix | typeof path.win32,
): string | undefined {
  const cacheDir = getPlaywrightCacheDir(platform, env, homeDir, pathApi);
  if (!existsSync(cacheDir)) {
    return undefined;
  }

  let entries: string[];
  try {
    entries = readdirSync(cacheDir);
  } catch {
    return undefined;
  }

  const chromiumDirs = entries
    .filter((name) => name.startsWith('chromium-'))
    .sort((a, b) => parseRevision(b, 'chromium-') - parseRevision(a, 'chromium-'));

  const chromiumRelPaths =
    platform === 'darwin'
      ? [
          'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
          'chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
          'chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium',
          'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
        ]
      : platform === 'win32'
        ? ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe']
        : ['chrome-linux64/chrome', 'chrome-linux/chrome'];

  for (const dir of chromiumDirs) {
    for (const rel of chromiumRelPaths) {
      const candidate = pathApi.join(cacheDir, dir, ...rel.split('/'));
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }

  const headlessDirs = entries
    .filter((name) => name.startsWith('chromium_headless_shell-'))
    .sort(
      (a, b) =>
        parseRevision(b, 'chromium_headless_shell-') - parseRevision(a, 'chromium_headless_shell-'),
    );

  const headlessRelPaths =
    platform === 'darwin'
      ? [
          'chrome-headless-shell-mac-arm64/chrome-headless-shell',
          'chrome-headless-shell-mac-x64/chrome-headless-shell',
          'chrome-mac/headless_shell',
        ]
      : platform === 'win32'
        ? ['chrome-headless-shell-win64/chrome-headless-shell.exe', 'chrome-win/headless_shell.exe']
        : ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell'];

  for (const dir of headlessDirs) {
    for (const rel of headlessRelPaths) {
      const candidate = pathApi.join(cacheDir, dir, ...rel.split('/'));
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }

  return undefined;
}

function getSystemBrowserCandidates(
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv,
  pathApi: typeof path.posix | typeof path.win32,
): string[] {
  if (platform === 'darwin') {
    return [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ];
  }

  if (platform === 'win32') {
    const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(
      (v): v is string => Boolean(v && v.trim().length > 0),
    );
    const rels = [
      ['Google', 'Chrome', 'Application', 'chrome.exe'],
      ['Chromium', 'Application', 'chrome.exe'],
      ['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'],
      ['Microsoft', 'Edge', 'Application', 'msedge.exe'],
    ];
    const candidates: string[] = [];
    for (const root of roots) {
      for (const rel of rels) {
        candidates.push(pathApi.join(root, ...rel));
      }
    }
    return candidates;
  }

  // Linux / BSD
  const names = [
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    'brave-browser',
    'microsoft-edge',
    'microsoft-edge-stable',
  ];
  const dirs = new Set<string>(['/usr/bin', '/usr/local/bin', '/snap/bin']);
  if (env.PATH) {
    for (const dir of env.PATH.split(':')) {
      if (dir.trim().length > 0) {
        dirs.add(dir);
      }
    }
  }
  const candidates: string[] = [];
  for (const name of names) {
    for (const dir of dirs) {
      candidates.push(pathApi.join(dir, name));
    }
  }
  return candidates;
}

/**
 * Discover a usable Chrome/Chromium executable in priority order:
 * 1. Explicit `chromePath` option
 * 2. `CHROME_PATH` environment variable
 * 3. Playwright browser cache (`PLAYWRIGHT_BROWSERS_PATH` or OS default)
 * 4. Standard OS installation paths for Chrome, Chromium, Brave, or Edge
 */
export function discoverBrowser(options: DiscoverBrowserOptions = {}): string {
  const deps = options.deps ?? {};
  const platform = deps.platform ?? process.platform;
  const env = deps.env ?? process.env;
  const homeDir = deps.homeDir ?? os.homedir();
  const existsSync = deps.existsSync ?? fs.existsSync;
  const readdirSync = deps.readdirSync ?? ((p: string) => fs.readdirSync(p));
  const pathApi = platform === 'win32' ? path.win32 : path.posix;

  const explicit = options.chromePath?.trim();
  if (explicit) {
    if (existsSync(explicit)) {
      return explicit;
    }
    throw new Error(`Configured chromePath does not exist: ${explicit}`);
  }

  const envChrome = env.CHROME_PATH?.trim();
  if (envChrome) {
    if (existsSync(envChrome)) {
      return envChrome;
    }
    throw new Error(`CHROME_PATH does not exist: ${envChrome}`);
  }

  const cached = findPlaywrightChromium(
    platform,
    env,
    homeDir,
    existsSync,
    readdirSync,
    pathApi,
  );
  if (cached) {
    return cached;
  }

  for (const candidate of getSystemBrowserCandidates(platform, env, pathApi)) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    [
      'Could not find a Chrome or Chromium executable.',
      'Install Playwright Chromium with:',
      '  npx playwright-core install chromium',
      'Or point merprint to an existing browser via the CHROME_PATH environment variable.',
    ].join('\n'),
  );
}

/**
 * Build headless Chromium launch arguments appropriate for the current platform/environment.
 */
export function getLaunchArgs(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const args: string[] = [];
  if (platform === 'linux') {
    args.push('--disable-dev-shm-usage');
    const isCi = Boolean(env.CI && env.CI !== '0' && env.CI !== 'false');
    const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
    if (isCi || isRoot) {
      args.push('--no-sandbox', '--disable-setuid-sandbox');
    }
  }
  return args;
}

import { describe, expect, it } from 'vitest';
import { discoverBrowser, getLaunchArgs } from '../../src/browser.js';

describe('discoverBrowser', () => {
  it('prefers explicit chromePath option over env and system paths', () => {
    const found = discoverBrowser({
      chromePath: '/custom/chrome',
      deps: {
        platform: 'linux',
        env: { CHROME_PATH: '/env/chrome' },
        homeDir: '/home/user',
        existsSync: (p) => p === '/custom/chrome' || p === '/env/chrome',
        readdirSync: () => [],
      },
    });
    expect(found).toBe('/custom/chrome');
  });

  it('uses CHROME_PATH when set and valid', () => {
    const found = discoverBrowser({
      deps: {
        platform: 'linux',
        env: { CHROME_PATH: '/opt/google/chrome' },
        homeDir: '/home/user',
        existsSync: (p) => p === '/opt/google/chrome',
        readdirSync: () => [],
      },
    });
    expect(found).toBe('/opt/google/chrome');
  });

  it('throws if CHROME_PATH is set to a missing binary', () => {
    expect(() =>
      discoverBrowser({
        deps: {
          platform: 'linux',
          env: { CHROME_PATH: '/missing/chrome' },
          homeDir: '/home/user',
          existsSync: () => false,
          readdirSync: () => [],
        },
      }),
    ).toThrow(/CHROME_PATH does not exist/);
  });

  it('picks the newest Chromium revision from the Playwright cache on Linux', () => {
    const cacheDir = '/home/user/.cache/ms-playwright';
    const existing = new Set([
      cacheDir,
      `${cacheDir}/chromium-1140/chrome-linux/chrome`,
      `${cacheDir}/chromium-1255/chrome-linux64/chrome`,
    ]);

    const found = discoverBrowser({
      deps: {
        platform: 'linux',
        env: {},
        homeDir: '/home/user',
        existsSync: (p) => existing.has(p),
        readdirSync: (p) => (p === cacheDir ? ['chromium-1140', 'chromium-1255'] : []),
      },
    });

    expect(found).toBe(`${cacheDir}/chromium-1255/chrome-linux64/chrome`);
  });

  it('discovers macOS Playwright cache and falls back to /Applications Chrome', () => {
    const found = discoverBrowser({
      deps: {
        platform: 'darwin',
        env: {},
        homeDir: '/Users/dev',
        existsSync: (p) => p === '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        readdirSync: () => [],
      },
    });
    expect(found).toBe('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  });

  it('discovers Windows system Chrome under PROGRAMFILES', () => {
    const winChrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    const found = discoverBrowser({
      deps: {
        platform: 'win32',
        env: {
          LOCALAPPDATA: 'C:\\Users\\dev\\AppData\\Local',
          PROGRAMFILES: 'C:\\Program Files',
        },
        homeDir: 'C:\\Users\\dev',
        existsSync: (p) => p === winChrome,
        readdirSync: () => [],
      },
    });
    expect(found).toBe(winChrome);
  });

  it('throws an actionable error with playwright-core install instructions when no browser is found', () => {
    expect(() =>
      discoverBrowser({
        deps: {
          platform: 'linux',
          env: {},
          homeDir: '/home/user',
          existsSync: () => false,
          readdirSync: () => [],
        },
      }),
    ).toThrow(/npx playwright-core install chromium/);
  });
});

describe('getLaunchArgs', () => {
  it('adds --no-sandbox on Linux CI', () => {
    const args = getLaunchArgs('linux', { CI: 'true' });
    expect(args).toContain('--disable-dev-shm-usage');
    expect(args).toContain('--no-sandbox');
    expect(args).toContain('--disable-setuid-sandbox');
  });

  it('returns empty args on macOS', () => {
    expect(getLaunchArgs('darwin', { CI: 'true' })).toEqual([]);
  });
});

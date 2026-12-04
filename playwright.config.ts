import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4300',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env['CHROME_BIN'] || undefined, args: ['--no-sandbox'] },
  },
  webServer: {
    command: 'node e2e/serve.mjs',
    url: 'http://localhost:4300',
    reuseExistingServer: true,
  },
});

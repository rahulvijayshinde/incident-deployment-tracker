import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 120000,
  use: {
    baseURL: 'http://localhost:5173',
    browserName: 'chromium',
    headless: true
  },
  webServer: [
    {
      command: 'npm --prefix ../server start',
      url: 'http://localhost:5000/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { NODE_ENV: 'test', ENABLE_E2E_CLEANUP: 'true' },
      stdout: 'pipe',
      stderr: 'pipe'
    },
    {
      command: 'npm run dev -- --host localhost --strictPort',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      stdout: 'pipe',
      stderr: 'pipe'
    }
  ]
});

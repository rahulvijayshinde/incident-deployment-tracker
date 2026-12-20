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
      reuseExistingServer: false,
      timeout: 120000
    },
    {
      command: 'npm run dev -- --host localhost --strictPort',
      url: 'http://localhost:5173',
      reuseExistingServer: false,
      timeout: 120000
    }
  ]
});

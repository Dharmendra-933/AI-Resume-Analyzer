import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL: 'http://localhost:3000',
    browserName: 'chromium',
    launchOptions: process.env.ATS_CHROME ? {executablePath: process.env.ATS_CHROME} : {},
  },
});

import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'
const executablePath = process.env.FLOOR_CHROMIUM ?? (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
export default defineConfig({
  testDir: './tests/browser', workers: 2, timeout: 25000,
  use: { baseURL: 'http://127.0.0.1:4174', browserName: 'chromium', launchOptions: { executablePath, args: ['--disable-webgl'] } },
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 4174 --strictPort', url: 'http://127.0.0.1:4174', reuseExistingServer: false }
})

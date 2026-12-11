import { defineConfig, devices } from '@playwright/test'

// Runs against the production build, which carries its Content-Security-Policy in the page.
// Build first: `bun run build`.
export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 90_000 },
  fullyParallel: false, // one analysis at a time keeps timings honest on small CI machines
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    // Some sandboxes route localhost through a system proxy, which stalls the first request.
    launchOptions: { args: ['--no-proxy-server'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: 'bun run preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
})

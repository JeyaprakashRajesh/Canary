import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  fullyParallel: true,
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry"
  },
  webServer: {
    command: "npm run dev --workspace @canary/web",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    env: {
      E2E_BYPASS_AUTH: "1",
      NEXTAUTH_SECRET: "e2e-secret",
      NEXTAUTH_URL: "http://127.0.0.1:3000"
    }
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ]
});

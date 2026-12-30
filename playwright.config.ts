import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:13100",
    headless: true,
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "python -m http.server 13100 --bind 127.0.0.1 -d out",
    url: "http://127.0.0.1:13100",
    reuseExistingServer: false,
    timeout: 15000,
  },
});

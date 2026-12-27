import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";

if (!process.env.MONGODB_TEST_URI) {
  const name = `mozakara_test_${randomUUID().replaceAll("-", "")}`;
  process.env.MONGODB_TEST_URI = `mongodb://127.0.0.1:27028/${name}`;
  process.env.MOZAKARA_EPHEMERAL_TEST_DB = name;
}

export default defineConfig({
  testDir: "./scripts",
  globalTeardown: "./scripts/test-teardown.ts",
  use: {
    baseURL: "http://127.0.0.1:3100",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    env: {
      NEXT_DIST_DIR: ".next-test",
      MONGODB_URI: process.env.MONGODB_TEST_URI,
      // The local test server acts as the trusted proxy for isolated test clients.
      AUTH_CLIENT_IP_HEADER: "x-playwright-client-ip",
      BETTER_AUTH_URL: "http://127.0.0.1:3100",
      BETTER_AUTH_SECRET: "playwright-local-only-secret-never-use-in-production-123",
    },
  },
});

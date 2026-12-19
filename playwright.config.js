import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:5108";
export default defineConfig({
  testMatch: "**/*.spec.js",
  workers: 1,
  use: { baseURL, launchOptions: { executablePath: process.env.CHROME_PATH } },
  webServer: {
    command: "node backend/server.js --temporary",
    url: baseURL,
    env: { PORT: "5108" },
    timeout: 180000,
  },
});

import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@connect": resolve(__dirname, "src"),
      "@connect-shared": resolve(__dirname, "../shared"),
      "@bloom-voice": resolve(__dirname, "../../BLOOM_VOICE/frontend/src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: [resolve(__dirname, "tests/setup.ts")],
  },
});

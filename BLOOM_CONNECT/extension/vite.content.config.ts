import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    alias: {
      "@connect": resolve(__dirname, "src"),
      "@connect-shared": resolve(__dirname, "../shared"),
      "@bloom-voice": resolve(__dirname, "../../BLOOM_VOICE/frontend/src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    sourcemap: false,
    lib: {
      entry: resolve(__dirname, "src/content/index.ts"),
      name: "BloomConnectContentScript",
      formats: ["iife"],
      fileName: () => "content.js",
    },
  },
});

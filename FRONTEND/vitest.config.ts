import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const frontendNodeModules = path.resolve(__dirname, "node_modules");

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@frontend": path.resolve(__dirname, "src"),
      "@bloom-reader": path.resolve(__dirname, "../BLOOM_READER/frontend/src"),
      "@bloom-simplify": path.resolve(__dirname, "../BLOOM_SIMPLIFY/frontend/src"),
      "@bloom-voice": path.resolve(__dirname, "../BLOOM_VOICE/frontend/src"),
      "@bloom-visual": path.resolve(__dirname, "../BLOOM_VISUAL/frontend/src"),
      "@bloom-quiz": path.resolve(__dirname, "../BLOOM_QUIZ/frontend/src"),
      "@bloom-words": path.resolve(__dirname, "../BLOOM_WORDS/frontend/src"),
      "@bloom-notes": path.resolve(__dirname, "../BLOOM_NOTES/frontend/src"),
      "@bloom-lens": path.resolve(__dirname, "../BLOOM_LENS/frontend/src"),
      "@shared": path.resolve(__dirname, "../SHARED"),
      react: path.resolve(frontendNodeModules, "react"),
      "react-dom": path.resolve(frontendNodeModules, "react-dom"),
      "react-router-dom": path.resolve(frontendNodeModules, "react-router-dom"),
      "lucide-react": path.resolve(frontendNodeModules, "lucide-react"),
      "@xyflow/react": path.resolve(frontendNodeModules, "@xyflow/react"),
      "@tiptap/react": path.resolve(frontendNodeModules, "@tiptap/react"),
      "@tiptap/starter-kit": path.resolve(frontendNodeModules, "@tiptap/starter-kit"),
      "@tiptap/extension-highlight": path.resolve(frontendNodeModules, "@tiptap/extension-highlight"),
      "@tiptap/extension-task-list": path.resolve(frontendNodeModules, "@tiptap/extension-task-list"),
      "@tiptap/extension-task-item": path.resolve(frontendNodeModules, "@tiptap/extension-task-item"),
      "@tiptap/extension-table": path.resolve(frontendNodeModules, "@tiptap/extension-table"),
      "@testing-library/react": path.resolve(frontendNodeModules, "@testing-library/react"),
      "@testing-library/user-event": path.resolve(frontendNodeModules, "@testing-library/user-event"),
      vitest: path.resolve(frontendNodeModules, "vitest"),
    },
  },
  server: {
    fs: {
      allow: [path.resolve(__dirname, "..")],
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: [path.resolve(__dirname, "src/tests/setup.ts")],
    include: [
      "src/tests/**/*.test.{ts,tsx}",
      "../BLOOM_READER/frontend/src/tests/**/*.test.{ts,tsx}",
      "../BLOOM_SIMPLIFY/frontend/src/tests/**/*.test.{ts,tsx}",
      "../BLOOM_VOICE/frontend/src/tests/**/*.test.{ts,tsx}",
      "../BLOOM_VISUAL/frontend/src/tests/**/*.test.{ts,tsx}",
      "../BLOOM_QUIZ/frontend/src/tests/**/*.test.{ts,tsx}",
      "../BLOOM_WORDS/frontend/src/tests/**/*.test.{ts,tsx}",
      "../BLOOM_NOTES/frontend/src/tests/**/*.test.{ts,tsx}",
      "../BLOOM_LENS/frontend/src/tests/**/*.test.{ts,tsx}",
    ],
  },
});

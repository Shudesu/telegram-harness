import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    setupFiles: ["./scripts/test-offline.ts"],
    include: ["apps/**/*.test.{ts,tsx}", "packages/**/*.test.ts"],
  },
});

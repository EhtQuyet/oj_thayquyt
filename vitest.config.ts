import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          include: [
            "{packages/contracts,packages/db,packages/scratch,apps/api,apps/judge-worker}/**/*.test.ts",
          ],
          exclude: ["**/node_modules/**"],
          environment: "node",
          // PGlite khởi tạo WASM có thể chậm khi máy bận.
          hookTimeout: 60_000,
        },
      },
      {
        plugins: [react()],
        test: {
          name: "web",
          include: ["{apps/web,packages/ui}/**/*.test.{ts,tsx}"],
          exclude: ["**/node_modules/**"],
          environment: "happy-dom",
        },
      },
    ],
  },
});

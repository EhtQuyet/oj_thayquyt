import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // SVG luôn là file riêng để CSP không cần cho phép ảnh data:.
  build: { assetsInlineLimit: 0 },
  worker: { format: "es" },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": process.env.API_PROXY ?? "http://127.0.0.1:4000" },
  },
});

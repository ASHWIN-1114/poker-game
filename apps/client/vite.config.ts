import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The room server (wrangler dev) runs on 8787 (override with POKER_SERVER); WebSockets go through this proxy.
    proxy: { "/api": { target: process.env.POKER_SERVER ?? "http://127.0.0.1:8787", ws: true } },
  },
});

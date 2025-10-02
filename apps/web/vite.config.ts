import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(() => ({
  plugins: [react()],
  clearScreen: true,
  server: {
    port: 5173,
    strictPort: false,
    proxy: {
      "/status": "http://127.0.0.1:3001",
      "/qr": "http://127.0.0.1:3001",
      "/groups": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
      },
    },
  },
}));

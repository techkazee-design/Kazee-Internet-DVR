import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // During dev, proxy API calls to FastAPI so there's no CORS issue
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
  // Output to dist/ — FastAPI will serve this folder
  build: {
    outDir: "dist",
  },
});

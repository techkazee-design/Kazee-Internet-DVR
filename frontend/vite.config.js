import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "icon-192.svg", "icon-512.svg", "offline.html"],
      manifest: {
        name: "Kazee Internet DVR",
        short_name: "Kazee DVR",
        description: "Search, watch and download videos & music from YouTube, SoundCloud and 1000+ sites. Made in Nepal 🇳🇵",
        theme_color: "#7c3aed",
        background_color: "#05050f",
        display: "standalone",
        orientation: "portrait-primary",
        scope: "/",
        start_url: "/download",
        lang: "en",
        categories: ["entertainment", "music", "utilities"],
        icons: [
          {
            src: "/icon-192.svg",
            sizes: "192x192",
            type: "image/svg+xml",
            purpose: "any",
          },
          {
            src: "/icon-512.svg",
            sizes: "512x512",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
          {
            src: "/favicon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
        ],
        screenshots: [
          {
            src: "/icon-512.svg",
            sizes: "512x512",
            type: "image/svg+xml",
            form_factor: "narrow",
            label: "Kazee DVR Home Screen",
          },
        ],
        shortcuts: [
          {
            name: "Search Hub",
            short_name: "Search",
            description: "Search and download from YouTube & SoundCloud",
            url: "/search",
            icons: [{ src: "/favicon.svg", sizes: "any" }],
          },
          {
            name: "Download URL",
            short_name: "Download",
            description: "Paste any video URL to download",
            url: "/download",
            icons: [{ src: "/favicon.svg", sizes: "any" }],
          },
          {
            name: "My Library",
            short_name: "Library",
            description: "View your downloaded recordings",
            url: "/library",
            icons: [{ src: "/favicon.svg", sizes: "any" }],
          },
        ],
      },
      workbox: {
        // Cache the app shell (HTML, CSS, JS)
        globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
        // Network-first for API calls — never serve stale API data
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/kazee-dvr\.up\.railway\.app\/api\/.*/i,
            handler: "NetworkOnly",
          },
          {
            urlPattern: /^https:\/\/i\.ytimg\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "youtube-thumbnails",
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "StaleWhileRevalidate",
            options: { cacheName: "google-fonts-stylesheets" },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-webfonts",
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
        // Show offline page when network fails
        navigateFallback: "/offline.html",
        navigateFallbackDenylist: [/^\/api\//],
      },
      devOptions: {
        enabled: false, // Don't run service worker in dev mode
      },
    }),
  ],
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "dist",
  },
});

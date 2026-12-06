import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  // Keep the existing root-level HTML website untouched.
  // The new React application lives in /react-app.
  root: resolve(rootDir, "react-app"),
  base: "/Read-Easy-Buy-Easy/react-app/",
  build: {
    outDir: resolve(rootDir, "dist"),
    emptyOutDir: true,
    sourcemap: true
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true
  }
});
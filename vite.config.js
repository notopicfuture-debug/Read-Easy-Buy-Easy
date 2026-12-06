import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  // React sources stay isolated; the legacy HTML pages remain at repository root.
  root: resolve(rootDir, "react-app"),
  // .env.local is kept in the repository root beside .env.example.
  envDir: rootDir,
  base: process.env.NODE_ENV === "production" ? "/Read-Easy-Buy-Easy/react-app/dist/" : "/",
  build: {
    outDir: resolve(rootDir, "react-app/dist"),
    emptyOutDir: true,
    sourcemap: true
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true
  }
});
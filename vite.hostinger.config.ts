import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: resolve(root, "static"),
  publicDir: resolve(root, "public"),
  resolve: {
    alias: {
      "@": resolve(root, "src"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
  },
  build: {
    outDir: resolve(root, "dist"),
    emptyOutDir: true,
  },
  plugins: [tailwindcss(), react()],
});

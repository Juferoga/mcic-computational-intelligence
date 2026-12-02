import { defineConfig } from "vite";
import { resolve } from "node:path";

// Base relativa: la compilación funciona en cualquier ruta (por ejemplo GitHub Pages en /<repositorio>/).

export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        guion: resolve(import.meta.dirname, "guion.html"),
      },
    },
  },
});

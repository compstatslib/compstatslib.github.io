import { defineConfig } from "vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";

const here = fileURLToPath(new URL(".", import.meta.url));

// base "./" keeps asset URLs relative, so the same build works at the root of
// a domain and under a GitHub Pages project path.
//
// Three HTML entries (PLAN-007). index.html holds the landing and mounts the
// app. The two package pages are static, and each one carries its own title,
// description, and unfurl card, so a link to one of them shares as itself.
// They load no JavaScript at all.
export default defineConfig({
  plugins: [vue()],
  base: "./",
  build: {
    rollupOptions: {
      input: {
        main: resolve(here, "index.html"),
        r: resolve(here, "r/index.html"),
        ts: resolve(here, "ts/index.html"),
      },
    },
  },
});

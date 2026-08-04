import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// base "./" keeps asset URLs relative, so the same build works at the root of
// a domain and under a GitHub Pages project path.
export default defineConfig({
  plugins: [vue()],
  base: "./",
});

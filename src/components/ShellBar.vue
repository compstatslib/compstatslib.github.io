<script setup lang="ts">
// The app header, in two rows (PLAN-007 Q20). The top row is the site row:
// the mark and the three parts of the project, drawn the same way in
// index.html, r/index.html, and ts/index.html. The second row belongs to the
// playground alone and carries its two modes.
//
// One rule decides what goes where: the header holds navigation, and the
// page holds the document you have open. So the notebook title, the notebook
// picker, and a tool's name live in their own views, not here.
import { inject } from "vue";
import { GoKey } from "../shell/viewState";
// The CompStatsLib mark (the saddle surface), taken from the GitHub
// organization avatar at https://github.com/compstatslib.
import logoUrl from "../assets/compstatslib-logo.png";

defineProps<{
  /** Which tab reads as active; tool routes keep the Gallery tab on. */
  active: "gallery" | "notebook";
}>();

const go = inject(GoKey)!;
</script>

<template>
  <header>
    <!-- The site row. `site-bar`, `site-brand`, and `site-link` live in
         landing.css, which every page links, so the four bars cannot drift.
         A test holds the labels and the targets. -->
    <div class="site-bar">
      <!-- The mark is the way home (PLAN-007 task 2.9). It used to open the
           gallery, which the Gallery tab below it already does. -->
      <button
        class="site-brand"
        title="Back to the front page"
        @click="go({ view: 'landing' })"
      >
        <img class="site-mark" :src="logoUrl" alt="" />
        <span class="site-wordmark">CompStatsLib</span>
      </button>
      <nav class="site-nav">
        <span class="site-link on" aria-current="page">Playground</span>
        <a class="site-link pkg" href="./r/">R package</a>
        <a class="site-link pkg" href="./ts/">TS/JS package</a>
      </nav>
    </div>

    <!-- The section row. Only the playground has one. -->
    <div class="section-bar">
      <span class="tabs">
        <button
          class="tab"
          :class="{ on: active === 'gallery' }"
          @click="go({ view: 'gallery' })"
        >
          Gallery
        </button>
        <button
          class="tab"
          :class="{ on: active === 'notebook' }"
          @click="go({ view: 'notebook' })"
        >
          Notebook
        </button>
      </span>
    </div>
  </header>
</template>

<style scoped>
.section-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  padding: 6px 20px;
  min-height: 44px;
}
.tabs {
  display: inline-flex;
  gap: 2px;
  background: var(--fill-lite);
  border-radius: 8px;
  padding: 2px;
}
.tab {
  font: inherit;
  font-size: var(--fs-md);
  color: var(--ink2);
  background: none;
  border: none;
  border-radius: 6px;
  padding: 4px 14px;
  cursor: pointer;
}
.tab:hover {
  color: var(--ink);
}
.tab.on {
  background: var(--surface);
  color: var(--ink);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(30, 36, 42, 0.1);
}
</style>

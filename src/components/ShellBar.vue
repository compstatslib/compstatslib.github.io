<script setup lang="ts">
// The one topbar (PLAN-003 Q9, M1-B): brand, then the two tabs, then the
// active view's own chrome in the slot. Each view renders its own ShellBar
// so view chrome stays beside the controllers that drive it.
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
  <header class="shellbar">
    <!-- The mark is the way home (PLAN-007 task 2.9). It used to open the
         gallery, which the Gallery tab beside it already does. -->
    <button class="brand" title="Back to the front page" @click="go({ view: 'landing' })">
      <img class="mark" :src="logoUrl" alt="" />
      <span class="wordmark">CompStatsLib</span>
    </button>
    <!-- The three parts of the project (PLAN-007 Q19), the same nav the
         static pages draw. Playground is where you are, so it is a span. The
         two modes of the playground sit inside it, in its own position, so
         the toggle reads as belonging to this section and not to the site.
         The `site-nav` and `site-link` classes live in landing.css, which
         every page links, so the four bars cannot drift. -->
    <nav class="site-nav">
      <span class="site-link on" aria-current="page">Playground</span>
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
      <a class="site-link pkg" href="./r/">R package</a>
      <a class="site-link pkg" href="./ts/">TS/JS package</a>
    </nav>
    <slot />
  </header>
</template>

<style scoped>
.shellbar {
  display: flex;
  align-items: center;
  gap: 16px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  padding: 10px 20px;
  min-height: 54px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 9px;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
}
.mark {
  height: 36px;
  width: auto;
  display: block;
}
.wordmark {
  font-family: var(--font-mono);
  font-size: var(--fs-brand);
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.01em;
  color: var(--ink);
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

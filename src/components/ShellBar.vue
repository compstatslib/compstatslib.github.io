<script setup lang="ts">
// The one topbar (PLAN-003 Q9, M1-B): brand, then the two tabs, then the
// active view's own chrome in the slot. Each view renders its own ShellBar
// so view chrome stays beside the controllers that drive it.
import { inject } from "vue";
import { GoKey } from "../shell/viewState";

defineProps<{
  /** Which tab reads as active; tool routes keep the Gallery tab on. */
  active: "gallery" | "notebook";
}>();

const go = inject(GoKey)!;
</script>

<template>
  <header class="shellbar">
    <span class="brand">compstats</span>
    <nav class="tabs">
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
  font-family: var(--font-mono);
  font-size: 15px;
  font-weight: 600;
}
.tabs {
  display: flex;
  gap: 2px;
  background: var(--fill-lite);
  border-radius: 8px;
  padding: 2px;
}
.tab {
  font: inherit;
  font-size: 13px;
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

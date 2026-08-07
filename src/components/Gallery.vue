<script setup lang="ts">
// The gallery (PLAN-003 slice 3): the front door. Three families in the
// Q7 order — the zero-data tools greet a visitor who owns nothing yet.
// No notebook vocabulary anywhere on this page (Q11). A card with saved
// scratch work is itself the resume (Q12): one click continues; "Start
// fresh" hides behind the card's ··· menu and asks before it discards.
import { inject, onMounted, ref } from "vue";
import { galleryGroups, type ToolId } from "../tools/registry";
import { toolTeaser } from "../tools/teasers";
import { deleteScratch, scratchExists } from "../tools/scratch";
import { GoKey } from "../shell/viewState";
import ShellBar from "./ShellBar.vue";

const go = inject(GoKey)!;

const inProgress = ref<Partial<Record<ToolId, boolean>>>({});
const menuFor = ref<ToolId | null>(null);
const confirming = ref(false);

async function refreshProgress(): Promise<void> {
  const entries = await Promise.all(
    galleryGroups.flatMap((group) =>
      group.tools.map(
        async (tool) => [tool.id, await scratchExists(tool.id)] as const,
      ),
    ),
  );
  inProgress.value = Object.fromEntries(entries);
}

onMounted(refreshProgress);

function openMenu(tool: ToolId, event: Event): void {
  event.stopPropagation();
  confirming.value = false;
  menuFor.value = menuFor.value === tool ? null : tool;
}

async function startFresh(tool: ToolId, event: Event): Promise<void> {
  event.stopPropagation();
  if (!confirming.value) {
    confirming.value = true;
    return;
  }
  await deleteScratch(tool);
  menuFor.value = null;
  confirming.value = false;
  await refreshProgress();
}
</script>

<template>
  <div class="gallery">
    <ShellBar active="gallery" />
    <div class="scroll" @click="menuFor = null">
      <div class="wrap">
        <p class="intro">
          Nine small tools for statistics. Pick one — your data can come later.
        </p>

        <section v-for="group in galleryGroups" :key="group.id">
          <p class="caption">
            <span class="family">{{ group.name }}</span> · {{ group.caption }}
          </p>
          <div class="cards">
            <button
              v-for="tool in group.tools"
              :key="tool.id"
              class="card"
              @click="go({ view: 'tool', tool: tool.id })"
            >
              <span
                class="teaser"
                v-html="toolTeaser(tool.id)"
              ></span>
              <span class="row">
                <span class="label">{{ tool.label }}</span>
                <span
                  v-if="inProgress[tool.id]"
                  class="dots"
                  title="More"
                  @click="openMenu(tool.id, $event)"
                >···</span>
              </span>
              <span class="blurb">{{ tool.blurb }}</span>
              <span v-if="inProgress[tool.id]" class="resume">
                In progress — continue where you left off.
              </span>
              <span v-if="menuFor === tool.id" class="menu">
                <span
                  class="menu-item"
                  :class="{ danger: confirming }"
                  @click="startFresh(tool.id, $event)"
                >
                  {{ confirming ? "Discard this work?" : "Start fresh" }}
                </span>
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gallery {
  height: 100vh;
  display: flex;
  flex-direction: column;
}
.scroll {
  flex: 1;
  overflow-y: auto;
}
.wrap {
  max-width: 980px;
  margin: 0 auto;
  padding: 28px 24px 96px;
}
.intro {
  font-size: 17px;
  color: var(--ink2);
  margin: 0 0 24px;
}
.caption {
  font-size: 14px;
  color: var(--ink2);
  border-bottom: 1px solid var(--line-soft);
  padding-bottom: 6px;
  margin: 26px 0 14px;
}
.family {
  font-weight: 600;
  color: var(--ink);
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 14px;
}
.card {
  position: relative;
  font: inherit;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px;
  cursor: pointer;
  color: var(--ink);
}
.card:hover {
  border-color: var(--accent);
}
.teaser {
  display: block;
  background: var(--scene-bg);
  border-radius: 6px;
}
.teaser :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}
.teaser :deep(.tz) {
  stroke: var(--ink2);
  stroke-width: 1.4;
  fill: none;
}
.teaser :deep(.tza) {
  stroke: var(--accent);
  stroke-width: 1.6;
  fill: none;
}
.teaser :deep(.tzd) {
  fill: var(--ink2);
}
.teaser :deep(.tzdash) {
  stroke: var(--ink2);
  stroke-width: 1.2;
  stroke-dasharray: 4 4;
  fill: none;
}
.teaser :deep(.tzf) {
  fill: var(--accent);
  opacity: 0.16;
}
.teaser :deep(.tzda) {
  fill: var(--accent);
  opacity: 0.55;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.label {
  font-weight: 600;
  font-size: 15px;
}
.dots {
  color: var(--ink2);
  border-radius: 4px;
  padding: 0 6px;
  letter-spacing: 0.06em;
}
.dots:hover {
  background: var(--fill-lite);
  color: var(--ink);
}
.blurb {
  font-size: 13px;
  color: var(--ink2);
  line-height: 1.4;
}
.resume {
  font-size: 12px;
  color: var(--accent);
}
.menu {
  position: absolute;
  right: 10px;
  top: 34px;
  z-index: 10;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.12);
  padding: 4px;
}
.menu-item {
  display: block;
  font-size: 13px;
  color: var(--ink2);
  border-radius: 4px;
  padding: 4px 10px;
  white-space: nowrap;
}
.menu-item:hover {
  background: var(--fill-lite);
  color: var(--ink);
}
.menu-item.danger {
  color: var(--error-ink);
  background: var(--error-bg);
}
</style>

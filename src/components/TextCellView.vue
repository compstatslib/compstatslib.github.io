<script setup lang="ts">
// A markdown text cell: preview by default, click (or start empty) to edit.
import { nextTick, onMounted, ref, watch } from "vue";
import { renderMarkdown } from "../notebook/markdown";
import type { TextCell } from "../data/workspace";
import CellToolbar from "./CellToolbar.vue";

const props = defineProps<{ cell: TextCell; first?: boolean; last?: boolean }>();
const emit = defineEmits<{
  save: [id: string, text: string];
  remove: [id: string];
  move: [id: string, direction: "up" | "down"];
}>();

const editing = ref(props.cell.text === "");
const draft = ref(props.cell.text);
const area = ref<HTMLTextAreaElement | null>(null);

// The textarea must take focus itself: without it, typing lands nowhere
// and blur (the save trigger) can never fire.
watch(editing, async (on) => {
  if (on) {
    await nextTick();
    area.value?.focus();
  }
});
onMounted(() => {
  if (editing.value) area.value?.focus();
});

function open(): void {
  draft.value = props.cell.text;
  editing.value = true;
}

function close(): void {
  editing.value = false;
  if (draft.value !== props.cell.text) emit("save", props.cell.id, draft.value);
}
</script>

<template>
  <div class="text-cell">
    <textarea
      v-if="editing"
      ref="area"
      v-model="draft"
      rows="4"
      placeholder="Write markdown — # headings, **bold**, - lists…"
      @blur="close"
    ></textarea>
    <!-- Q9: local-only self-XSS surface; sanitize before sharing ships. -->
    <div v-else class="preview" @click="open" v-html="renderMarkdown(cell.text)"></div>
    <CellToolbar
      :first="first"
      :last="last"
      @up="emit('move', cell.id, 'up')"
      @down="emit('move', cell.id, 'down')"
      @remove="emit('remove', cell.id)"
    />
  </div>
</template>

<style scoped>
.text-cell {
  position: relative;
}
.text-cell :deep(.cell-toolbar) {
  opacity: 0;
  transition: opacity 0.15s;
}
.text-cell:hover :deep(.cell-toolbar),
.text-cell:focus-within :deep(.cell-toolbar) {
  opacity: 1;
}
textarea {
  width: 100%;
  font-family: var(--font-mono);
  font-size: var(--fs-base);
  line-height: 1.5;
  color: var(--ink);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 10px 12px;
  resize: vertical;
}
.preview {
  min-height: 24px;
  cursor: text;
  padding: 2px 0;
}
.preview :deep(h1),
.preview :deep(h2),
.preview :deep(h3) {
  margin: 0.4em 0 0.3em;
  line-height: 1.2;
}
.preview :deep(p),
.preview :deep(ul),
.preview :deep(ol) {
  margin: 0.35em 0;
}
.preview :deep(code) {
  font-family: var(--font-mono);
  font-size: 0.88em;
  background: var(--fill-lite);
  border-radius: 4px;
  padding: 1px 4px;
}
</style>

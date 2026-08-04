<script setup lang="ts">
// A markdown text cell: preview by default, click (or start empty) to edit.
import { nextTick, onMounted, ref, watch } from "vue";
import { renderMarkdown } from "../notebook/markdown";
import type { TextCell } from "../data/workspace";

const props = defineProps<{ cell: TextCell }>();
const emit = defineEmits<{
  save: [id: string, text: string];
  remove: [id: string];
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
    <button class="ghost remove" title="Delete cell" @click="emit('remove', cell.id)">✕</button>
  </div>
</template>

<style scoped>
.text-cell {
  position: relative;
}
.text-cell:hover .remove,
.text-cell:focus-within .remove {
  opacity: 1;
}
textarea {
  width: 100%;
  font-family: var(--font-mono);
  font-size: 14px;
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
.remove {
  position: absolute;
  top: 2px;
  right: -30px;
  opacity: 0;
  transition: opacity 0.15s;
}
.ghost {
  border: none;
  background: none;
  color: var(--ink2);
  font-size: 13px;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 4px;
}
.ghost:hover {
  background: var(--fill-lite);
  color: var(--error-ink);
}
</style>

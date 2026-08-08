<script setup lang="ts">
// The data drawer: workspace datasets (rename, delete) plus the two entry
// points for new data — a CSV/TSV file and the bundled demos.
import { nextTick, ref, watch } from "vue";
import type { StoredDataset } from "../data/workspace";
import type { DemoDataset } from "../data/demos";

defineProps<{ datasets: StoredDataset[]; demos: DemoDataset[] }>();
const emit = defineEmits<{
  file: [file: File];
  demo: [demo: DemoDataset];
  rename: [id: string, name: string];
  remove: [id: string];
}>();

const renamingId = ref<string | null>(null);
const renameDraft = ref("");
// A template ref inside v-for collects into an array; only one rename
// input renders at a time, so the first entry is it.
const renameInput = ref<HTMLInputElement[]>([]);
const confirmingId = ref<string | null>(null);
const previewId = ref<string | null>(null);

const PREVIEW_ROWS = 5;

function previewRows(dataset: StoredDataset): string[][] {
  const columns = Object.keys(dataset.frame);
  const total = columns.length > 0 ? dataset.frame[columns[0]!]!.length : 0;
  return Array.from({ length: Math.min(total, PREVIEW_ROWS) }, (_, row) =>
    columns.map((name) => {
      const value = dataset.frame[name]?.[row];
      if (typeof value === "number" && Number.isNaN(value)) return "NA";
      return value === undefined ? "" : String(value);
    }),
  );
}

// The input must take focus itself: without it, typing lands nowhere and
// blur (the save trigger) can never fire.
watch(renamingId, async (id) => {
  if (id !== null) {
    await nextTick();
    renameInput.value[0]?.focus();
    renameInput.value[0]?.select();
  }
});

function dims(dataset: StoredDataset): string {
  const columns = Object.keys(dataset.frame);
  const rows = columns.length > 0 ? dataset.frame[columns[0]!]!.length : 0;
  return `${rows} × ${columns.length}`;
}

function pickFile(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) emit("file", file);
  input.value = "";
}

function startRename(dataset: StoredDataset): void {
  renamingId.value = dataset.id;
  renameDraft.value = dataset.name;
}

function finishRename(id: string): void {
  renamingId.value = null;
  if (renameDraft.value.trim() !== "") emit("rename", id, renameDraft.value.trim());
}

function askRemove(id: string): void {
  if (confirmingId.value === id) {
    confirmingId.value = null;
    emit("remove", id);
  } else {
    confirmingId.value = id;
  }
}
</script>

<template>
  <div class="drawer">
    <h2>Data</h2>

    <ul v-if="datasets.length" class="dataset-list">
      <li v-for="dataset in datasets" :key="dataset.id">
        <div class="row">
          <input
            v-if="renamingId === dataset.id"
            ref="renameInput"
            v-model="renameDraft"
            class="rename"
            @blur="finishRename(dataset.id)"
            @keyup.enter="($event.target as HTMLInputElement).blur()"
          />
          <button v-else class="name" title="Rename" @click="startRename(dataset)">
            {{ dataset.name }}
          </button>
          <button
            class="ghost"
            :class="{ confirming: confirmingId === dataset.id }"
            :title="confirmingId === dataset.id ? 'Click again to delete' : 'Delete dataset'"
            @click="askRemove(dataset.id)"
            @blur="confirmingId = null"
          >
            {{ confirmingId === dataset.id ? "sure?" : "✕" }}
          </button>
        </div>
        <button
          class="meta"
          :title="previewId === dataset.id ? 'Hide preview' : 'Preview first rows'"
          @click="previewId = previewId === dataset.id ? null : dataset.id"
        >
          {{ dims(dataset) }} · {{ dataset.source }} {{ previewId === dataset.id ? "▾" : "▸" }}
        </button>
        <div v-if="previewId === dataset.id" class="preview-scroll">
          <table>
            <thead>
              <tr>
                <th v-for="name in Object.keys(dataset.frame)" :key="name">{{ name }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in previewRows(dataset)" :key="index">
                <td v-for="(value, col) in row" :key="col">{{ value }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </li>
    </ul>
    <p v-else class="empty">No datasets yet. Import a file or add a demo.</p>

    <label class="import-button">
      + Import CSV / TSV
      <input type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" @change="pickFile" />
    </label>

    <h3>Demo datasets</h3>
    <ul class="demo-list">
      <li v-for="demo in demos" :key="demo.key">
        <button class="demo" :title="demo.description" @click="emit('demo', demo)">
          + {{ demo.name }}
        </button>
      </li>
    </ul>

    <p class="honesty">
      Datasets stay in this browser only. Nothing uploads. The browser can
      remove this storage to free space. Use the Export button to keep a
      notebook file. That file is the durable save.
    </p>
  </div>
</template>

<style scoped>
.drawer {
  display: grid;
  gap: 10px;
  align-content: start;
}
h2 {
  font-size: var(--fs-lg);
  margin: 0;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink2);
}
h3 {
  font-size: var(--fs-sm);
  margin: 8px 0 0;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink2);
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.name {
  font: inherit;
  font-size: var(--fs-base);
  border: none;
  background: none;
  color: var(--ink);
  text-align: left;
  padding: 0;
  cursor: text;
  overflow-wrap: anywhere;
}
.rename {
  font: inherit;
  font-size: var(--fs-base);
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 2px 6px;
}
.meta {
  font-family: var(--font-mono);
  font-size: var(--fs-xs);
  color: var(--ink2);
  border: none;
  background: none;
  padding: 0;
  cursor: pointer;
  text-align: left;
}
.meta:hover {
  color: var(--accent);
}
.preview-scroll {
  overflow-x: auto;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  margin-top: 4px;
}
.preview-scroll table {
  border-collapse: collapse;
  font-size: var(--fs-xs);
  font-family: var(--font-mono);
}
.preview-scroll th,
.preview-scroll td {
  padding: 2px 6px;
  border-bottom: 1px solid var(--line-soft);
  text-align: left;
  white-space: nowrap;
  color: var(--ink2);
}
.preview-scroll th {
  color: var(--ink);
  background: var(--fill-lite);
}
.ghost {
  border: none;
  background: none;
  color: var(--ink2);
  font-size: var(--fs-sm);
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}
.ghost:hover,
.ghost.confirming {
  background: var(--error-bg);
  color: var(--error-ink);
}
.empty {
  font-size: var(--fs-md);
  color: var(--ink2);
  margin: 0;
}
.import-button {
  display: block;
  font-size: var(--fs-base);
  border: 1px dashed var(--line);
  border-radius: 6px;
  padding: 8px 10px;
  text-align: center;
  color: var(--ink2);
  cursor: pointer;
}
.import-button:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.import-button input {
  display: none;
}
.demo {
  font: inherit;
  font-size: var(--fs-md);
  border: none;
  background: none;
  color: var(--ink2);
  padding: 2px 0;
  cursor: pointer;
  text-align: left;
}
.demo:hover {
  color: var(--accent);
}
.honesty {
  font-size: var(--fs-sm);
  color: var(--ink2);
  border-top: 1px solid var(--line-soft);
  padding-top: 10px;
  margin: 8px 0 0;
}
</style>

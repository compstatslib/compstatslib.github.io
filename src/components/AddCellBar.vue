<script setup lang="ts">
// The add-cell control: the dashed bar at the end of the document, or — with
// `compact` — a hover-revealed insertion divider between cells (D8).
// "+ analysis" opens the tool chooser (Phase 4): a tool select from the
// registry plus a dataset select; datasets that cannot back the chosen tool
// are disabled with the tool's hint.
import { computed, ref } from "vue";
import type { StoredDataset } from "../data/workspace";
import { getTool, toolList, type ToolId } from "../tools/registry";

const props = defineProps<{ datasets: StoredDataset[]; compact?: boolean }>();
const emit = defineEmits<{ addText: []; addAnalysis: [tool: ToolId, datasetId: string] }>();

const picking = ref(false);
const toolId = ref<ToolId>(toolList[0]!.id);
const datasetId = ref("");

const tool = computed(() => getTool(toolId.value));

function defaultDataset(): string {
  return props.datasets.find((d) => tool.value.canUse(d.frame))?.id ?? "";
}

function openPicker(): void {
  picking.value = true;
  datasetId.value = defaultDataset();
}

function pickTool(): void {
  if (datasetId.value === "" || !canBack(datasetId.value)) datasetId.value = defaultDataset();
}

function canBack(id: string): boolean {
  const dataset = props.datasets.find((d) => d.id === id);
  return dataset !== undefined && tool.value.canUse(dataset.frame);
}

const ready = computed(() => !tool.value.needsDataset || datasetId.value !== "");

const noUsableDataset = computed(
  () => tool.value.needsDataset && !props.datasets.some((d) => tool.value.canUse(d.frame)),
);

function confirm(): void {
  if (!ready.value) return;
  picking.value = false;
  emit("addAnalysis", toolId.value, datasetId.value);
}
</script>

<template>
  <div class="add-cell" :class="{ compact, active: picking }">
    <div class="content">
      <template v-if="!picking">
        <button @click="emit('addText')">+ text</button>
        <button :disabled="datasets.length === 0" @click="openPicker">+ analysis</button>
        <span v-if="datasets.length === 0 && !compact" class="hint"
          >import a dataset to add an analysis</span
        >
      </template>
      <template v-else>
        <select v-model="toolId" class="tool" @change="pickTool">
          <option v-for="t in toolList" :key="t.id" :value="t.id">{{ t.label }}</option>
        </select>
        <label v-if="tool.needsDataset">
          of
          <select v-model="datasetId">
            <option v-if="noUsableDataset" disabled value="">no suitable dataset</option>
            <option
              v-for="dataset in datasets"
              :key="dataset.id"
              :value="dataset.id"
              :disabled="!tool.canUse(dataset.frame)"
            >
              {{ dataset.name
              }}{{ tool.canUse(dataset.frame) ? "" : ` (${tool.datasetHint})` }}
            </option>
          </select>
        </label>
        <span v-if="noUsableDataset" class="hint">{{ tool.datasetHint }}</span>
        <button :disabled="!ready" @click="confirm">Add</button>
        <button @click="picking = false">Cancel</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.add-cell {
  border: 1px dashed var(--line);
  border-radius: 8px;
  padding: 10px 14px;
}
.content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}
button {
  font: inherit;
  font-size: var(--fs-base);
  border: none;
  background: none;
  color: var(--ink2);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
}
button:hover:not(:disabled) {
  color: var(--accent);
  background: var(--fill-lite);
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
.hint {
  font-size: var(--fs-md);
  color: var(--ink2);
  font-style: italic;
}
label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-base);
  color: var(--ink2);
}
select {
  font: inherit;
  font-size: var(--fs-base);
}

/* Compact divider: a thin strip whose pill of controls appears on hover
   (or while picking). Negative margins fold the strip into the document's
   grid gap so the resting cell rhythm barely changes. */
.add-cell.compact {
  border: none;
  border-radius: 0;
  padding: 0;
  height: 14px;
  margin: -15px 0;
  position: relative;
  display: flex;
  align-items: center;
}
.add-cell.compact:hover,
.add-cell.compact.active {
  z-index: 3;
}
.add-cell.compact::before {
  content: "";
  flex: 1;
  border-top: 1px dashed transparent;
}
.add-cell.compact:hover::before,
.add-cell.compact.active::before {
  border-top-color: var(--line);
}
.add-cell.compact .content {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  opacity: 0;
  pointer-events: none;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 2px 10px;
  gap: 6px;
  flex-wrap: nowrap;
  white-space: nowrap;
}
.add-cell.compact:hover .content,
.add-cell.compact.active .content {
  opacity: 1;
  pointer-events: auto;
}
.add-cell.compact button,
.add-cell.compact label,
.add-cell.compact select {
  font-size: var(--fs-sm);
}
.add-cell.compact button {
  padding: 2px 6px;
}
</style>

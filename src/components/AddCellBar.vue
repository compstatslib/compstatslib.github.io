<script setup lang="ts">
// The add-cell control: the dashed bar at the end of the document, or — with
// `compact` — a hover-revealed insertion divider between cells (D8).
// "+ analysis" opens a dataset picker; datasets without three numeric
// columns cannot back a 3D scatter, so they are disabled in the list.
import { ref } from "vue";
import type { StoredDataset } from "../data/workspace";
import { canPlotScatter3d } from "../tools/scatter3d";

const props = defineProps<{ datasets: StoredDataset[]; compact?: boolean }>();
const emit = defineEmits<{ addText: []; addAnalysis: [datasetId: string] }>();

const picking = ref(false);
const datasetId = ref("");

function openPicker(): void {
  picking.value = true;
  datasetId.value = props.datasets.find((d) => canPlotScatter3d(d.frame))?.id ?? "";
}

function confirm(): void {
  if (datasetId.value === "") return;
  picking.value = false;
  emit("addAnalysis", datasetId.value);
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
        <label>
          3D scatter of
          <select v-model="datasetId">
            <option
              v-for="dataset in datasets"
              :key="dataset.id"
              :value="dataset.id"
              :disabled="!canPlotScatter3d(dataset.frame)"
            >
              {{ dataset.name
              }}{{ canPlotScatter3d(dataset.frame) ? "" : " (needs 3 numeric columns)" }}
            </option>
          </select>
        </label>
        <button :disabled="datasetId === ''" @click="confirm">Add</button>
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
  font-size: 14px;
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
label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--ink2);
}
select {
  font: inherit;
  font-size: 14px;
}
.hint {
  font-size: 13px;
  color: var(--ink2);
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
  font-size: 12px;
}
.add-cell.compact button {
  padding: 2px 6px;
}
</style>

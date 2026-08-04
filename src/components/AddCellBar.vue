<script setup lang="ts">
// The dashed add-cell control at the end of the document. "+ analysis"
// opens a dataset picker; datasets without three numeric columns cannot
// back a 3D scatter, so they are disabled in the list.
import { ref } from "vue";
import type { StoredDataset } from "../data/workspace";
import { canPlotScatter3d } from "../tools/scatter3d";

const props = defineProps<{ datasets: StoredDataset[] }>();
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
  <div class="add-cell">
    <template v-if="!picking">
      <button @click="emit('addText')">+ text</button>
      <button :disabled="datasets.length === 0" @click="openPicker">+ analysis</button>
      <span v-if="datasets.length === 0" class="hint">import a dataset to add an analysis</span>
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
</template>

<style scoped>
.add-cell {
  border: 1px dashed var(--line);
  border-radius: 8px;
  padding: 10px 14px;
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
</style>

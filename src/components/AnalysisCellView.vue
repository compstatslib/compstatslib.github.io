<script setup lang="ts">
// An analysis card in the document. Phase 2 renders the spike scatter card
// on the referenced dataset; per-card config persistence lands in 3.1a/3.2.
import { computed } from "vue";
import type { AnalysisCell, StoredDataset } from "../data/workspace";
import Scatter3dCard from "./Scatter3dCard.vue";

const props = defineProps<{ cell: AnalysisCell; datasets: StoredDataset[] }>();
const emit = defineEmits<{ remove: [id: string] }>();

const dataset = computed(() =>
  props.datasets.find((candidate) => candidate.id === props.cell.datasetId),
);
</script>

<template>
  <section class="analysis-cell">
    <header>
      <span class="tag">3D scatter · {{ dataset?.name ?? "missing dataset" }}</span>
      <button class="ghost" title="Delete cell" @click="emit('remove', cell.id)">✕</button>
    </header>
    <Scatter3dCard v-if="dataset" :frame="dataset.frame" />
    <p v-else class="error">
      The dataset for this card is no longer in the workspace. Delete the card,
      or import the dataset again.
    </p>
  </section>
</template>

<style scoped>
.analysis-cell {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 12px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.tag {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink2);
  background: var(--fill);
  border-radius: 4px;
  padding: 3px 8px;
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
.error {
  font-size: 14px;
  color: var(--error-ink);
  background: var(--error-bg);
  border: 1px solid var(--error-line);
  border-radius: 6px;
  padding: 10px 12px;
  margin: 0;
}
</style>

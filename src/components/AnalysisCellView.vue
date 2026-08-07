<script setup lang="ts">
// An analysis card in the document: header (tool tag, dataset picker,
// viewport-size presets) around the tool's card component, dispatched by the
// cell's tool id (Phase 4). Option and dataset changes go up as a patch for
// the notebook controller to persist (PLAN-001 tasks 3.1a/3.2).
import { computed } from "vue";
import type { AnalysisCell, StoredDataset } from "../data/workspace";
import type { AnalysisCellChanges } from "../notebook/notebook";
import { getTool } from "../tools/registry";
import { TOOL_CARDS as CARDS } from "./toolCards";
import CellToolbar from "./CellToolbar.vue";

const props = defineProps<{
  cell: AnalysisCell;
  datasets: StoredDataset[];
  first?: boolean;
  last?: boolean;
}>();
const emit = defineEmits<{
  remove: [id: string];
  patch: [id: string, changes: AnalysisCellChanges];
  move: [id: string, direction: "up" | "down"];
}>();

const SIZES = [
  { label: "S", height: 300 },
  { label: "M", height: 420 },
  { label: "L", height: 600 },
];
const DEFAULT_HEIGHT = 420;

const tool = computed(() => getTool(props.cell.tool));

// A merged 2D model binds a dataset only on its Dataset side (Q17); the
// header select appears with it so the cell can name its data.
const wantsData = computed(
  () =>
    tool.value.group === "models2d" &&
    (props.cell.options as { source?: string }).source === "data",
);

const dataset = computed(() =>
  props.datasets.find((candidate) => candidate.id === props.cell.datasetId),
);

function rebind(event: Event): void {
  emit("patch", props.cell.id, { datasetId: (event.target as HTMLSelectElement).value });
}
</script>

<template>
  <section class="analysis-cell">
    <header>
      <span class="tag"
        >{{ tool.label }}<template v-if="tool.needsDataset || wantsData"> ·</template></span
      >
      <select
        v-if="tool.needsDataset || wantsData"
        class="dataset"
        :value="cell.datasetId"
        @change="rebind"
      >
        <option v-if="!dataset" :value="cell.datasetId">
          {{ cell.datasetId ? "missing dataset" : "pick a dataset" }}
        </option>
        <option v-for="d in datasets" :key="d.id" :value="d.id">{{ d.name }}</option>
      </select>
      <span class="spacer"></span>
      <span class="sizes">
        <button
          v-for="size in SIZES"
          :key="size.label"
          class="ghost"
          :class="{ active: (cell.height ?? DEFAULT_HEIGHT) === size.height }"
          :title="`Plot height ${size.height}px`"
          @click="emit('patch', cell.id, { height: size.height })"
        >
          {{ size.label }}
        </button>
      </span>
    </header>
    <CellToolbar
      :first="first"
      :last="last"
      @up="emit('move', cell.id, 'up')"
      @down="emit('move', cell.id, 'down')"
      @remove="emit('remove', cell.id)"
    />
    <component
      :is="CARDS[cell.tool]"
      v-if="!tool.needsDataset"
      :frame="dataset?.frame"
      :saved="cell.options"
      :height="cell.height"
      @change="(options: AnalysisCell['options']) => emit('patch', cell.id, { options })"
    />
    <component
      :is="CARDS[cell.tool]"
      v-else-if="dataset"
      :frame="dataset.frame"
      :saved="cell.options"
      :height="cell.height"
      @change="(options: AnalysisCell['options']) => emit('patch', cell.id, { options })"
    />
    <p v-else class="error">
      The dataset for this card is no longer in the workspace. Pick another
      dataset above, import it again, or delete the card.
    </p>
  </section>
</template>

<style scoped>
.analysis-cell {
  position: relative;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 12px;
}
.analysis-cell :deep(.cell-toolbar) {
  opacity: 0;
  transition: opacity 0.15s;
}
.analysis-cell:hover :deep(.cell-toolbar),
.analysis-cell:focus-within :deep(.cell-toolbar) {
  opacity: 1;
}
header {
  display: flex;
  align-items: center;
  gap: 8px;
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
.dataset {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink2);
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--surface);
  padding: 2px 4px;
}
.spacer {
  flex: 1;
}
.sizes {
  display: flex;
  gap: 2px;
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
}
.ghost.active {
  background: var(--fill);
  color: var(--ink);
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

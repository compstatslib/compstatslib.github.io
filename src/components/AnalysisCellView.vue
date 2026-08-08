<script setup lang="ts">
// An analysis card in the document: header (tool tag, data controls,
// viewport-size presets) around the tool's card component, dispatched by the
// cell's tool id (Phase 4). Option and dataset changes go up as a patch for
// the notebook controller to persist (PLAN-001 tasks 3.1a/3.2).
//
// The 3D tools bind a dataset by id — the select rebinds, and a vanished
// dataset shows the missing-data row. A 2D model stores points plus an
// origin record instead (Q18): "Load data…" zips a notebook dataset into
// the points, the pickers re-zip other columns, and a load that would
// discard clicked points asks first (Q18c).
import { computed, ref } from "vue";
import type { AnalysisCell, StoredDataset } from "../data/workspace";
import type { AnalysisCellChanges } from "../notebook/notebook";
import {
  loadColumnChoices,
  loadedPointsOptions,
  type Load2dToolId,
} from "../tools/load2d";
import { migratedImportOptions, type PointsOrigin } from "../tools/points";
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
const is2d = computed(() => tool.value.group === "models2d");

const dataset = computed(() =>
  props.datasets.find((candidate) => candidate.id === props.cell.datasetId),
);

// A pre-Q18 2D cell materializes its data side into points against the
// dataset it was bound to; nothing is written until the next user change.
const savedOptions = computed(() =>
  is2d.value
    ? migratedImportOptions(
        props.cell.options as Record<string, unknown>,
        dataset.value && {
          name: dataset.value.name,
          frame: dataset.value.frame,
        },
      )
    : (props.cell.options as Record<string, unknown>),
);

// --- the 2D load controls (Q18e) ---------------------------------------
const usable = computed(() =>
  props.datasets.filter((candidate) => tool.value.canUse(candidate.frame)),
);
const origin = computed(
  () => (savedOptions.value as { origin?: PointsOrigin }).origin,
);
// The origin names its dataset; when the notebook holds one by that name,
// the pickers can re-zip. A gone dataset leaves the points untouched.
const originDataset = computed(() =>
  origin.value === undefined
    ? undefined
    : usable.value.find((candidate) => candidate.name === origin.value!.dataset),
);
const columnChoices = computed(() =>
  originDataset.value === undefined
    ? undefined
    : loadColumnChoices(props.cell.tool as Load2dToolId, originDataset.value.frame),
);

const pointCount = computed(
  () => (savedOptions.value as { points?: readonly unknown[] }).points?.length ?? 0,
);

const clicksAtRisk = computed(() => {
  const count = pointCount.value;
  if (!is2d.value || count === 0) return 0;
  return origin.value === undefined ? count : origin.value.edited;
});

const pending = ref<(() => void) | null>(null);

function guarded(run: () => void): void {
  if (clicksAtRisk.value > 0) {
    pending.value = run;
    return;
  }
  run();
}

function confirmPending(): void {
  const action = pending.value;
  pending.value = null;
  action?.();
}

function applyLoad(source: StoredDataset, x?: string, y?: string): void {
  const loaded = loadedPointsOptions(
    props.cell.tool as Load2dToolId,
    savedOptions.value as { points: readonly { x: number; y: number }[] },
    { name: source.name, frame: source.frame },
    x,
    y,
  );
  emit("patch", props.cell.id, { options: loaded as AnalysisCell["options"] });
}

function loadFrom(event: Event): void {
  const select = event.target as HTMLSelectElement;
  const picked = usable.value.find((candidate) => candidate.id === select.value);
  // Snap the select back: its value mirrors the origin, not a binding.
  select.value = originDataset.value?.id ?? "";
  if (!picked) return;
  guarded(() => applyLoad(picked));
}

// Clicked points and loaded columns are one thing to the user, so one
// control empties the plot and drops the origin with it.
function clearData(): void {
  emit("patch", props.cell.id, {
    options: {
      ...(savedOptions.value as Record<string, unknown>),
      points: [],
      origin: undefined,
    } as AnalysisCell["options"],
  });
}

function repickColumn(role: "x" | "y", event: Event): void {
  const select = event.target as HTMLSelectElement;
  const value = select.value;
  const source = originDataset.value;
  if (!source || !origin.value) return;
  const columns = { x: origin.value.x, y: origin.value.y, [role]: value };
  select.value = origin.value[role];
  guarded(() => applyLoad(source, columns.x, columns.y));
}

// --- the 3D binding (unchanged) ----------------------------------------
function rebind(event: Event): void {
  emit("patch", props.cell.id, { datasetId: (event.target as HTMLSelectElement).value });
}
</script>

<template>
  <section class="analysis-cell">
    <header>
      <span class="tag"
        >{{ tool.label }}<template v-if="tool.needsDataset || is2d"> ·</template></span
      >
      <select
        v-if="tool.needsDataset"
        class="dataset"
        :value="cell.datasetId"
        @change="rebind"
      >
        <option v-if="!dataset" :value="cell.datasetId">
          {{ cell.datasetId ? "missing dataset" : "pick a dataset" }}
        </option>
        <option v-for="d in datasets" :key="d.id" :value="d.id">{{ d.name }}</option>
      </select>
      <template v-else-if="is2d">
        <select
          class="dataset"
          :value="originDataset?.id ?? ''"
          :disabled="usable.length === 0"
          @change="loadFrom"
        >
          <option value="" disabled>Load data…</option>
          <option v-for="d in usable" :key="d.id" :value="d.id">{{ d.name }}</option>
        </select>
        <template v-if="origin && columnChoices">
          <select
            class="dataset"
            :value="origin.x"
            title="x column"
            @change="repickColumn('x', $event)"
          >
            <option v-for="name in columnChoices.x" :key="name">{{ name }}</option>
          </select>
          <select
            class="dataset"
            :value="origin.y"
            title="y column"
            @change="repickColumn('y', $event)"
          >
            <option v-for="name in columnChoices.y" :key="name">{{ name }}</option>
          </select>
        </template>
        <button v-if="pointCount > 0" class="action" @click="clearData">
          Clear data
        </button>
        <template v-if="pending">
          <span class="ask">
            Discard {{ clicksAtRisk }} clicked
            {{ clicksAtRisk === 1 ? "point" : "points" }}?
          </span>
          <button class="ghost danger" @click="confirmPending">Discard and load</button>
          <button class="ghost" @click="pending = null">Keep</button>
        </template>
      </template>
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
      :saved="savedOptions"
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
  flex-wrap: wrap;
}
.tag {
  font-family: var(--font-mono);
  font-size: var(--fs-sm);
  color: var(--ink2);
  background: var(--fill);
  border-radius: 4px;
  padding: 3px 8px;
}
.dataset {
  font-family: var(--font-mono);
  font-size: var(--fs-sm);
  color: var(--ink2);
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--surface);
  padding: 2px 4px;
}
.ask {
  font-size: var(--fs-sm);
  color: var(--accent);
}
.spacer {
  flex: 1;
}
.sizes {
  display: flex;
  gap: 2px;
}
/* A real button, like the sampling card's Reset: "Clear data" drops the
   points and their dataset, so it must be findable, not ghosted. */
.action {
  font: inherit;
  font-size: var(--fs-md);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 3px 10px;
  cursor: pointer;
}
.action:hover {
  background: var(--fill-lite);
}
.ghost {
  border: none;
  background: none;
  color: var(--ink2);
  font-size: var(--fs-md);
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
.ghost.danger {
  color: var(--accent);
}
.error {
  font-size: var(--fs-base);
  color: var(--error-ink);
  background: var(--error-bg);
  border: 1px solid var(--error-line);
  border-radius: 6px;
  padding: 10px 12px;
  margin: 0;
}
</style>

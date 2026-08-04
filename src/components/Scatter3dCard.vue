<script setup lang="ts">
// Phase 3 spike (PLAN-001, task 3.0): app-owned controls driving the
// library's plotScatter3d. Redraws go through Plotly.react, so the camera
// survives a control change (uirevision).
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { plotScatter3d } from "@compstats/core/3d";
import type { PlotlyRelayoutUpdate, Scatter3dHandle } from "@compstats/core/3d";
import type { DataFrame } from "@compstats/core";
import {
  canPlotScatter3d,
  defaultScatter3dOptions,
  scatter3dColumnChoices,
} from "../tools/scatter3d";

const props = defineProps<{ frame: DataFrame }>();

const NO_COLOR = "";

const surface = ref<HTMLDivElement | null>(null);
const note = ref<string | null>(null);
const error = ref<string | null>(null);
let handle: Scatter3dHandle | null = null;

const choices = computed(() => scatter3dColumnChoices(props.frame));
const config = reactive({
  ...defaultScatter3dOptions(props.frame),
  color: NO_COLOR,
  size: 4,
  opacity: 0.85,
});

async function draw() {
  if (surface.value === null || !canPlotScatter3d(props.frame)) return;
  try {
    handle = await plotScatter3d(surface.value, props.frame, {
      x: config.x,
      y: config.y,
      z: config.z,
      color: config.color === NO_COLOR ? undefined : config.color,
      size: Number(config.size),
      opacity: Number(config.opacity),
    });
    // Tint the 3D viewport so its clipping bounds are visible against the
    // white page. The library's plot options and PlotlyRelayoutUpdate type
    // expose no background settings yet (PLAN-001 Q8), hence the cast.
    await handle.plotly.relayout(surface.value, {
      "scene.bgcolor": "#eef3f6",
    } as unknown as PlotlyRelayoutUpdate);
    note.value = handle.note;
    error.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

onMounted(draw);
watch(config, draw);
watch(
  () => props.frame,
  () => {
    Object.assign(config, defaultScatter3dOptions(props.frame), { color: NO_COLOR });
  },
);
onBeforeUnmount(() => {
  if (handle !== null && surface.value !== null) handle.plotly.purge(surface.value);
});
</script>

<template>
  <section class="scatter3d-card">
    <p v-if="!canPlotScatter3d(frame)" class="error">
      This dataset needs at least three numeric columns for a 3D scatterplot.
    </p>
    <template v-else>
      <div class="controls">
        <label>
          x
          <select v-model="config.x">
            <option v-for="name in choices.axes" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          y
          <select v-model="config.y">
            <option v-for="name in choices.axes" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          z
          <select v-model="config.z">
            <option v-for="name in choices.axes" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          color
          <select v-model="config.color">
            <option value="">none</option>
            <option v-for="name in choices.color" :key="name">{{ name }}</option>
          </select>
        </label>
        <label>
          size
          <input v-model.number="config.size" type="range" min="1" max="12" step="1" />
        </label>
        <label>
          opacity
          <input v-model.number="config.opacity" type="range" min="0.1" max="1" step="0.05" />
        </label>
      </div>
      <div ref="surface" class="surface"></div>
      <p v-if="error" class="error">{{ error }}</p>
      <p v-else-if="note" class="note">{{ note }}</p>
    </template>
  </section>
</template>

<style scoped>
.scatter3d-card {
  border: 1px solid #d0d5da;
  border-radius: 8px;
  padding: 12px;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 8px;
}
.controls label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}
.surface {
  min-height: 420px;
  border: 1px solid #e3e7ea;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(30, 36, 42, 0.06), 0 4px 12px rgba(30, 36, 42, 0.08);
  overflow: hidden;
}
.note {
  font-size: 13px;
  color: #5d6670;
}
.error {
  font-size: 14px;
  color: #b04a2f;
  background: #fdf3f0;
  border: 1px solid #e8bcae;
  border-radius: 6px;
  padding: 10px 12px;
}
</style>

<script setup lang="ts">
// Spike harness for PLAN-001 task 3.0. Phase 2 replaces this with the
// notebook document (top bar, cells, data drawer) per Q7.
import { computed, ref } from "vue";
import { demoDatasets } from "./data/demos";
import Scatter3dCard from "./components/Scatter3dCard.vue";

const demos = demoDatasets();
const selectedKey = ref(demos[0]!.key);
const selected = computed(() => demos.find((demo) => demo.key === selectedKey.value)!);
</script>

<template>
  <main>
    <h1>compstats — scatter3d spike</h1>
    <label>
      demo dataset
      <select v-model="selectedKey">
        <option v-for="demo in demos" :key="demo.key" :value="demo.key">
          {{ demo.name }}
        </option>
      </select>
    </label>
    <Scatter3dCard :frame="selected.frame" />
  </main>
</template>

<style scoped>
main {
  max-width: 900px;
  margin: 0 auto;
  padding: 24px;
  font-family: system-ui, sans-serif;
}
label {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}
</style>

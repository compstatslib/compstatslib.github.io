<script setup lang="ts">
// Import preview (PLAN-001 task 2.2): editable name, first rows of the
// parsed table, and a type chip per column that re-parses on toggle. All
// parsing state lives in the ImportFlow controller; this file only renders.
import { computed } from "vue";
import type { ImportFlow } from "../data/importFlow";

const PREVIEW_ROWS = 8;

const props = defineProps<{ flow: ImportFlow }>();
const emit = defineEmits<{ commit: []; cancel: [] }>();

const columns = computed(() => Object.keys(props.flow.preview.value?.frame ?? {}));
const rows = computed(() => {
  const frame = props.flow.preview.value?.frame ?? {};
  const count = Math.min(props.flow.preview.value?.rowCount ?? 0, PREVIEW_ROWS);
  return Array.from({ length: count }, (_, row) =>
    columns.value.map((name) => formatValue(frame[name]?.[row])),
  );
});

function formatValue(value: number | string | boolean | undefined): string {
  if (typeof value === "number" && Number.isNaN(value)) return "NA";
  return value === undefined ? "" : String(value);
}

function toggleType(column: string): void {
  const current = props.flow.preview.value?.types[column];
  props.flow.overrideType(column, current === "numeric" ? "categorical" : "numeric");
}
</script>

<template>
  <section class="import-dialog">
    <header>
      <h2>Import dataset</h2>
      <label>
        name
        <input v-model="flow.name.value" type="text" />
      </label>
    </header>

    <p v-if="flow.error.value" class="error">{{ flow.error.value }}</p>

    <template v-else-if="flow.preview.value">
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th v-for="name in columns" :key="name">
                <span class="col-name">{{ name }}</span>
                <button
                  class="chip"
                  :title="`Parse as ${flow.preview.value.types[name] === 'numeric' ? 'categorical' : 'numeric'} instead`"
                  @click="toggleType(name)"
                >
                  {{ flow.preview.value.types[name] }}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in rows" :key="index">
              <td v-for="(value, col) in row" :key="col">{{ value }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="meta">
        {{ flow.preview.value.rowCount }} rows
        <template v-if="flow.preview.value.rowCount > PREVIEW_ROWS">
          (showing first {{ PREVIEW_ROWS }})</template>
        <template v-if="flow.preview.value.badRows.length">
          · dropped malformed rows: {{ flow.preview.value.badRows.join(", ") }}</template>
      </p>
    </template>

    <footer>
      <button class="primary" :disabled="!flow.preview.value" @click="emit('commit')">
        Add to workspace
      </button>
      <button @click="emit('cancel')">Cancel</button>
    </footer>
  </section>
</template>

<style scoped>
.import-dialog {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 16px;
  display: grid;
  gap: 12px;
}
header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
h2 {
  font-size: var(--fs-xl);
  margin: 0;
}
label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-base);
  color: var(--ink2);
}
input {
  font: inherit;
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 4px 8px;
}
.table-scroll {
  overflow-x: auto;
  border: 1px solid var(--line-soft);
  border-radius: 6px;
}
table {
  border-collapse: collapse;
  width: 100%;
  font-size: var(--fs-base);
}
th,
td {
  text-align: left;
  padding: 6px 10px;
  border-bottom: 1px solid var(--line-soft);
  white-space: nowrap;
}
th {
  background: var(--fill-lite);
}
.col-name {
  font-family: var(--font-mono);
  font-size: var(--fs-md);
  margin-right: 8px;
}
.chip {
  font-family: var(--font-mono);
  font-size: var(--fs-xs);
  color: var(--ink2);
  background: var(--fill);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 1px 8px;
  cursor: pointer;
}
.chip:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.meta {
  font-size: var(--fs-md);
  color: var(--ink2);
  margin: 0;
}
footer {
  display: flex;
  gap: 8px;
}
button {
  font: inherit;
  font-size: var(--fs-base);
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
  border-radius: 6px;
  padding: 6px 14px;
  cursor: pointer;
}
.primary {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
.primary:disabled {
  opacity: 0.5;
  cursor: default;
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

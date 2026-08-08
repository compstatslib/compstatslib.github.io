<script setup lang="ts">
// The hover toolbar shared by every cell kind (D8): move up/down and
// delete, floated off the cell's right edge. The parent reveals it on
// hover/focus via the .cell-toolbar class.
defineProps<{ first?: boolean; last?: boolean }>();
const emit = defineEmits<{ up: []; down: []; remove: [] }>();
</script>

<template>
  <div class="cell-toolbar">
    <button class="ghost arrow" title="Move cell up" :disabled="first" @click="emit('up')">
      ▲
    </button>
    <button class="ghost arrow" title="Move cell down" :disabled="last" @click="emit('down')">
      ▼
    </button>
    <button class="ghost remove" title="Delete cell" @click="emit('remove')">✕</button>
  </div>
</template>

<style scoped>
.cell-toolbar {
  position: absolute;
  top: 2px;
  right: -30px;
  display: flex;
  flex-direction: column;
  gap: 2px;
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
.arrow {
  font-size: var(--fs-cap);
}
.ghost:disabled {
  opacity: 0.3;
  cursor: default;
}
.ghost:hover:not(:disabled) {
  background: var(--fill-lite);
}
.remove:hover:not(:disabled) {
  color: var(--error-ink);
}
</style>

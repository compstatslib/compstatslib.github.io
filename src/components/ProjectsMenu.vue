<script setup lang="ts">
// Topbar projects menu: switch, create, delete, and import-from-file. Any
// project can be deleted, including the open one — the switcher then falls
// back to the most recent remaining project or a fresh blank one (D5).
import { ref } from "vue";
import type { ProjectEntry } from "../data/projects";

const props = defineProps<{
  projects: ProjectEntry[];
  currentId: string;
  importError: string;
}>();
const emit = defineEmits<{
  open: [id: string];
  create: [];
  remove: [id: string];
  importFile: [file: File];
  storage: [];
}>();

const menuOpen = ref(false);
const confirmingId = ref<string | null>(null);

function label(project: ProjectEntry): string {
  return project.title || "Untitled notebook";
}

function openProject(id: string): void {
  menuOpen.value = false;
  if (id !== props.currentId) emit("open", id);
}

function create(): void {
  menuOpen.value = false;
  emit("create");
}

function askRemove(id: string): void {
  if (confirmingId.value === id) {
    confirmingId.value = null;
    emit("remove", id);
  } else {
    confirmingId.value = id;
  }
}

// The way back from a refusal (PLAN-008 Q5). The app never asks twice on
// its own, so this is the only route to the storage question.
function askStorage(): void {
  menuOpen.value = false;
  emit("storage");
}

function pickFile(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) emit("importFile", file);
  input.value = "";
  // The menu stays open so a refused file's reason is visible.
}
</script>

<template>
  <div class="projects">
    <button class="trigger" title="Switch or manage notebooks" @click="menuOpen = !menuOpen">
      Notebooks ▾
    </button>
    <div v-if="menuOpen" class="backdrop" @click="menuOpen = false" />
    <div v-if="menuOpen" class="panel">
      <ul>
        <li v-for="project in projects" :key="project.id" class="row">
          <button
            class="name"
            :class="{ current: project.id === currentId }"
            @click="openProject(project.id)"
          >
            {{ label(project) }}
            <span v-if="project.id === currentId" class="open-tag">open</span>
          </button>
          <button
            class="ghost"
            :class="{ confirming: confirmingId === project.id }"
            :title="
              confirmingId === project.id
                ? 'Click again to delete this notebook and its datasets'
                : 'Delete notebook'
            "
            @click="askRemove(project.id)"
            @blur="confirmingId = null"
          >
            {{ confirmingId === project.id ? "sure?" : "✕" }}
          </button>
        </li>
      </ul>
      <button class="action" @click="create">+ New notebook</button>
      <label class="action">
        Import notebook file…
        <input type="file" accept=".json,application/json" @change="pickFile" />
      </label>
      <button class="action storage" @click="askStorage">
        Keep this in browser storage…
      </button>
      <p v-if="importError" class="error">{{ importError }}</p>
    </div>
  </div>
</template>

<style scoped>
.projects {
  position: relative;
}
.trigger {
  font: inherit;
  font-size: var(--fs-md);
  color: var(--ink2);
  background: none;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 4px 10px;
  cursor: pointer;
}
.trigger:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
}
.panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 41;
  min-width: 260px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.12);
  padding: 8px;
  display: grid;
  gap: 4px;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0 0 4px;
  display: grid;
  gap: 2px;
  border-bottom: 1px solid var(--line-soft);
}
.row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.name {
  font: inherit;
  font-size: var(--fs-base);
  flex: 1;
  text-align: left;
  border: none;
  background: none;
  color: var(--ink);
  padding: 4px 6px;
  border-radius: 4px;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.name:hover {
  background: var(--fill-lite);
}
.name.current {
  font-weight: 600;
}
.open-tag {
  font-family: var(--font-mono);
  font-size: var(--fs-cap);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--accent);
  margin-left: 6px;
}
.ghost {
  border: none;
  background: none;
  color: var(--ink2);
  font-size: var(--fs-sm);
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}
.ghost:hover,
.ghost.confirming {
  background: var(--error-bg);
  color: var(--error-ink);
}
.action {
  display: block;
  font: inherit;
  font-size: var(--fs-md);
  color: var(--ink2);
  background: none;
  border: none;
  text-align: left;
  padding: 4px 6px;
  border-radius: 4px;
  cursor: pointer;
}
.action:hover {
  color: var(--accent);
  background: var(--fill-lite);
}
.action input {
  display: none;
}
/* A setting, not a notebook action: it sits below its own rule. */
.action.storage {
  border-top: 1px solid var(--line-soft);
  margin-top: 4px;
  padding-top: 8px;
}
.error {
  margin: 0;
  font-size: var(--fs-sm);
  color: var(--error-ink);
  background: var(--error-bg);
  border-radius: 4px;
  padding: 6px 8px;
}
</style>

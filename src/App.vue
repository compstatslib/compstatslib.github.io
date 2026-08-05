<script setup lang="ts">
// Root: which project is open (PLAN-002). The registry and switcher own the
// project list; ProjectShell owns everything inside one project and is
// remounted per project via :key, so no per-project state can leak across a
// switch.
import { onMounted } from "vue";
import { createProjectRegistry } from "./data/projects";
import { createProjectSwitcher } from "./data/useProjects";
import ProjectShell from "./components/ProjectShell.vue";

const switcher = createProjectSwitcher(createProjectRegistry());

onMounted(() => switcher.init());

async function importFile(file: File): Promise<void> {
  await switcher.importText(await file.text());
}
</script>

<template>
  <ProjectShell
    v-if="switcher.current.value"
    :key="switcher.current.value.id"
    :project="switcher.current.value"
    :projects="switcher.projects.value"
    :import-error="switcher.importError.value"
    @open="switcher.open"
    @create="switcher.create"
    @remove="switcher.remove"
    @import-file="importFile"
    @title="switcher.setTitle"
  />
</template>

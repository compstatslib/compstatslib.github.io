<script setup lang="ts">
// Root: which view is open (PLAN-003) and which notebook is open
// (PLAN-002). The view state owns the hash route; the switcher owns the
// notebook list. ProjectShell is remounted per notebook via :key, and the
// workbench per tool, so no per-container state leaks across a switch.
import { inject, onMounted } from "vue";
import { createProjectRegistry } from "./data/projects";
import { createProjectSwitcher } from "./data/useProjects";
import { ViewStateKey } from "./shell/viewState";
import ProjectShell from "./components/ProjectShell.vue";
import Gallery from "./components/Gallery.vue";
import Workbench from "./components/Workbench.vue";

const switcher = createProjectSwitcher(createProjectRegistry());
// main.ts owns the view state and provides it, because the static landing
// follows the same route from outside the Vue tree (PLAN-007 task 2.8).
const route = inject(ViewStateKey)!.route;

onMounted(() => switcher.init());

async function importFile(file: File): Promise<void> {
  await switcher.importText(await file.text());
}
</script>

<template>
  <!-- The landing renders nothing here: it is static markup in index.html
       that syncLanding shows (PLAN-007 Q2). If a view rendered too, the
       app's ShellBar would stand beside the landing's own bar. -->
  <template v-if="route.view === 'landing'" />
  <Gallery v-else-if="route.view === 'gallery'" />
  <Workbench
    v-else-if="route.view === 'tool'"
    :key="route.tool"
    :tool-id="route.tool"
    :project="switcher.current.value"
  />
  <ProjectShell
    v-else-if="switcher.current.value"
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

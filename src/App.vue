<script setup lang="ts">
// Root: which view is open (PLAN-003) and which notebook is open
// (PLAN-002). The view state owns the hash route; the switcher owns the
// notebook list. ProjectShell is remounted per notebook via :key, and the
// workbench per tool, so no per-container state leaks across a switch.
//
// Nothing here writes on load (PLAN-008 slice 3). A notebook is made when
// the reader asks for one — by opening the notebook page, or by pressing
// "Add to notebook…" — and the storage modal comes first (Q8). This file
// renders that modal once for the whole app.
import { inject, onMounted, provide, watch } from "vue";
import { createProjectRegistry } from "./data/projects";
import { createProjectSwitcher, SwitcherKey } from "./data/useProjects";
import { createStorageConsent, StorageConsentKey } from "./data/persistence";
import { sweepToolDatabases } from "./data/legacyScratch";
import { ViewStateKey } from "./shell/viewState";
import ProjectShell from "./components/ProjectShell.vue";
import Gallery from "./components/Gallery.vue";
import StorageConsent from "./components/StorageConsent.vue";
import Workbench from "./components/Workbench.vue";

const switcher = createProjectSwitcher(createProjectRegistry());
const consent = createStorageConsent();
provide(SwitcherKey, switcher);
provide(StorageConsentKey, consent);

// main.ts owns the view state and provides it, because the static landing
// follows the same route from outside the Vue tree (PLAN-007 task 2.8).
const route = inject(ViewStateKey)!.route;

onMounted(async () => {
  await switcher.init();
  // A tool wrote a database before PLAN-008 slice 2. It writes none now, so
  // the old ones are dead weight. The sweep is silent (Q3).
  void sweepToolDatabases();
  // Watched after init, so the two never race for the same notebook. The
  // notebook page is a request for a notebook, so it makes one when none
  // exists — and the ask comes first (Q8), because the notebook is the one
  // thing that writes. So no database exists before the reader answers.
  watch(
    () => route.value.view,
    async (view) => {
      if (view !== "notebook") return;
      await consent.ask();
      await switcher.ensureNotebook();
    },
    { immediate: true },
  );
});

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

  <StorageConsent :consent="consent" />
</template>

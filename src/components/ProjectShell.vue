<script setup lang="ts">
// One open project's notebook shell (PLAN-002 D5): top bar, data drawer, and
// the document. The root App remounts this component per project (:key), so
// everything here — workspace, controllers — binds to one project database.
// All state logic lives in the tested controllers; this file wires them up.
import { inject, onMounted, ref } from "vue";
import { createWorkspace } from "../data/workspace";
import { createNotebook } from "../notebook/notebook";
import { createDatasetList } from "../data/useDatasets";
import { createImportFlow } from "../data/importFlow";
import { StorageConsentKey } from "../data/persistence";
import { demoDatasets, type DemoDataset } from "../data/demos";
import type { ProjectEntry } from "../data/projects";
import { exportProject, projectFileName, serializeProject } from "../data/projectFile";
import { getTool, type ToolId } from "../tools/registry";
import TextCellView from "./TextCellView.vue";
import AnalysisCellView from "./AnalysisCellView.vue";
import DataDrawer from "./DataDrawer.vue";
import ImportDialog from "./ImportDialog.vue";
import AddCellBar from "./AddCellBar.vue";
import ProjectsMenu from "./ProjectsMenu.vue";
import ShellBar from "./ShellBar.vue";

const props = defineProps<{
  project: ProjectEntry;
  projects: ProjectEntry[];
  importError: string;
}>();
const emit = defineEmits<{
  open: [id: string];
  create: [];
  remove: [id: string];
  importFile: [file: File];
  title: [title: string];
}>();

const workspace = createWorkspace(props.project.dbName);
const notebook = createNotebook(workspace);
const datasetList = createDatasetList(workspace);
const importFlow = createImportFlow(workspace);
const demos = demoDatasets();

const drawerOpen = ref(true);
const importing = ref(false);

// The first write of any kind asks the reader about durable storage
// (PLAN-008 Q2). The write waits for the answer, so the reader decides
// before their work lands, and the app asks at most once.
const consent = inject(StorageConsentKey)!;

onMounted(async () => {
  await notebook.load();
  await datasetList.refresh();
});

async function changeTitle(title: string): Promise<void> {
  await notebook.setTitle(title);
  // The registry caches the title for the projects list (D3).
  emit("title", title);
}

async function exportCurrent(): Promise<void> {
  const file = await exportProject(workspace);
  const blob = new Blob([serializeProject(file)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = projectFileName(file.title);
  anchor.click();
  URL.revokeObjectURL(url);
}

async function startImport(file: File): Promise<void> {
  importFlow.start(file.name, await file.text());
  importing.value = true;
}

async function commitImport(): Promise<void> {
  await consent.ask();
  await importFlow.commit();
  await datasetList.refresh();
  importing.value = false;
}

async function addDemo(demo: DemoDataset): Promise<void> {
  await consent.ask();
  await importFlow.commitDemo(demo);
  await datasetList.refresh();
}

async function addText(at?: number): Promise<void> {
  await consent.ask();
  await notebook.addTextCell(at);
}

async function addAnalysis(tool: ToolId, datasetId: string, at?: number): Promise<void> {
  const definition = getTool(tool);
  const dataset = definition.needsDataset
    ? datasetList.datasets.value.find((d) => d.id === datasetId)
    : undefined;
  if (definition.needsDataset && !dataset) return;
  await consent.ask();
  await notebook.addAnalysisCell(
    tool,
    dataset?.id,
    definition.defaultOptions(dataset?.frame),
    at,
  );
}
</script>

<template>
  <div class="shell">
    <ShellBar active="notebook" />

    <div class="body">
      <aside :class="{ open: drawerOpen }">
        <button
          class="rail-toggle"
          :title="drawerOpen ? 'Collapse data drawer' : 'Open data drawer'"
          @click="drawerOpen = !drawerOpen"
        >
          {{ drawerOpen ? "◂" : "▸" }}<span v-if="!drawerOpen" class="rail-label">DATA</span>
        </button>
        <DataDrawer
          v-if="drawerOpen"
          :datasets="datasetList.datasets.value"
          :demos="demos"
          @file="startImport"
          @demo="addDemo"
          @rename="datasetList.rename"
          @remove="datasetList.remove"
        />
      </aside>

      <main class="doc-scroll">
        <div class="document">
        <!-- The open notebook is the document, so its name and the menu that
             switches it sit on the page, not in the header (user,
             2026-08-09). The header says where you are in the site. This says
             what you have open. -->
        <header class="doc-head">
          <div class="doc-actions">
            <ProjectsMenu
              :projects="props.projects"
              :current-id="props.project.id"
              :import-error="props.importError"
              @open="emit('open', $event)"
              @create="emit('create')"
              @remove="emit('remove', $event)"
              @import-file="emit('importFile', $event)"
              @storage="consent.reask()"
            />
            <button
              class="export"
              title="Download this notebook as a file"
              @click="exportCurrent"
            >
              Export
            </button>
          </div>
          <input
            class="title"
            :value="notebook.title.value"
            placeholder="Untitled notebook"
            @change="changeTitle(($event.target as HTMLInputElement).value)"
          />
        </header>

        <ImportDialog
          v-if="importing"
          :flow="importFlow"
          @commit="commitImport"
          @cancel="importing = false"
        />

        <template v-for="(cell, index) in notebook.cells.value" :key="cell.id">
          <AddCellBar
            compact
            :datasets="datasetList.datasets.value"
            @add-text="addText(index)"
            @add-analysis="(tool, datasetId) => addAnalysis(tool, datasetId, index)"
          />
          <TextCellView
            v-if="cell.kind === 'text'"
            :cell="cell"
            :first="index === 0"
            :last="index === notebook.cells.value.length - 1"
            @save="notebook.updateTextCell"
            @remove="notebook.deleteCell"
            @move="notebook.moveCell"
          />
          <AnalysisCellView
            v-else
            :cell="cell"
            :datasets="datasetList.datasets.value"
            :first="index === 0"
            :last="index === notebook.cells.value.length - 1"
            @remove="notebook.deleteCell"
            @patch="notebook.updateAnalysisCell"
            @move="notebook.moveCell"
          />
        </template>

          <AddCellBar
            :datasets="datasetList.datasets.value"
            @add-text="addText()"
            @add-analysis="(tool, datasetId) => addAnalysis(tool, datasetId)"
          />
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.shell {
  height: 100vh;
  display: flex;
  flex-direction: column;
}
/* The document header: what you have open, on the page (user, 2026-08-09).
   The actions sit above the name, so the name reads as the page title. */
.doc-head {
  margin: 0 0 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line-soft);
}
.doc-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}
.title {
  font: inherit;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ink);
  background: none;
  border: 1px solid transparent;
  border-radius: 8px;
  padding: 4px 8px;
  margin-left: -8px;
  width: 100%;
}
.title:hover,
.title:focus {
  border-color: var(--line);
  background: var(--surface);
  outline: none;
}
.export {
  font: inherit;
  font-size: var(--fs-md);
  color: var(--ink2);
  background: none;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 4px 10px;
  cursor: pointer;
}
.export:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.body {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: stretch;
}
aside {
  border-right: 1px solid var(--line);
  background: var(--surface);
  padding: 12px 10px;
  width: 44px;
  transition: width 0.15s;
  overflow-y: auto;
  flex-shrink: 0;
}
aside.open {
  width: 264px;
  padding: 12px 16px;
}
.rail-toggle {
  border: none;
  background: none;
  color: var(--ink2);
  font-size: var(--fs-md);
  cursor: pointer;
  padding: 2px 4px;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.rail-label {
  writing-mode: vertical-rl;
  font-family: var(--font-mono);
  font-size: var(--fs-cap);
  letter-spacing: 0.14em;
}
.doc-scroll {
  flex: 1;
  overflow-y: auto;
}
.document {
  max-width: 780px;
  margin: 0 auto;
  padding: 28px 24px 96px;
  display: grid;
  gap: 16px;
  align-content: start;
}
</style>

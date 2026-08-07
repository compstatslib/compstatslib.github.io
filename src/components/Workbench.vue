<script setup lang="ts">
// One tool, full attention (PLAN-003 slice 4). The note and the dataviz
// present as one fused unit; underneath they are two standard cells in
// this tool's hidden scratch (Q13). The right column holds the single
// data slot (Q15), the card's controls (layout "beside", Q5), and the
// "Add to notebook…" exit; "Save as file…" waits in the quiet ··· menu
// (Q11). Leaving loses nothing: the scratch persists per tool (Q3/Q12).
import { computed, nextTick, onMounted, ref, watch } from "vue";
import type { ProjectEntry } from "../data/projects";
import { createWorkspace, type StoredDataset, type Workspace } from "../data/workspace";
import { createImportFlow } from "../data/importFlow";
import { createPersistenceGuard } from "../data/persistence";
import { demoDatasets, type DemoDataset } from "../data/demos";
import { projectFileName, serializeProject } from "../data/projectFile";
import { renderMarkdown } from "../notebook/markdown";
import { addScratchToNotebook, createToolScratch } from "../tools/scratch";
import { getTool, type AnalysisOptions, type ToolId } from "../tools/registry";
import { GoKey } from "../shell/viewState";
import { inject } from "vue";
import { TOOL_CARDS } from "./toolCards";
import ShellBar from "./ShellBar.vue";
import ImportDialog from "./ImportDialog.vue";

const props = defineProps<{
  toolId: ToolId;
  /** The open notebook, the target of "Add to notebook…". */
  project?: ProjectEntry;
}>();

const go = inject(GoKey)!;
const tool = getTool(props.toolId);
const card = TOOL_CARDS[props.toolId];
const scratch = createToolScratch(props.toolId);
const ensurePersisted = createPersistenceGuard();

// A merged 2D model shows the data slot only on its Dataset side (Q17):
// the sketch side has no dataset, and Q15's slot belongs to the data side.
const wantsData = computed(() => {
  if (tool.group !== "models2d") return false;
  const options = scratch.analysis.value?.options as { source?: string } | undefined;
  return options?.source === "data";
});

const ready = ref(false);
onMounted(async () => {
  await scratch.load();
  // A tool that needs data opens alive on its default demo (Q17b). The seed
  // stays in memory: a visited tool is not work, so no DB and no resume
  // badge until a real change (Q12).
  if (tool.needsDataset && !scratch.dataset.value && tool.defaultDemo) {
    const demo = demoDatasets().find((entry) => entry.key === tool.defaultDemo);
    if (demo) {
      scratch.seed({
        id: crypto.randomUUID(),
        name: demo.name,
        source: "demo",
        createdAt: Date.now(),
        frame: demo.frame,
        types: demo.types,
      });
    }
  }
  noteDraft.value = scratch.note.value;
  editingNote.value = false;
  ready.value = true;
});

// --- the note half of the fused unit -----------------------------------
const editingNote = ref(false);
const noteDraft = ref("");
const noteArea = ref<HTMLTextAreaElement | null>(null);

watch(editingNote, async (on) => {
  if (on) {
    await nextTick();
    noteArea.value?.focus();
  }
});

function openNote(): void {
  noteDraft.value = scratch.note.value;
  editingNote.value = true;
}

async function closeNote(): Promise<void> {
  editingNote.value = false;
  if (noteDraft.value !== scratch.note.value) {
    void ensurePersisted();
    await scratch.setNote(noteDraft.value);
  }
}

// --- the single data slot (Q15) ----------------------------------------
const demos = demoDatasets().filter((demo) => tool.canUse(demo.frame));
const pickerOpen = ref(false);
const importing = ref(false);

// The import flow's only sink is the scratch's single slot: a commit
// replaces the tool's dataset instead of joining a collection.
const slotSink = {
  saveDataset: (dataset: StoredDataset) => scratch.setDataset(dataset),
} as unknown as Workspace;
const flow = createImportFlow(slotSink);

const datasetDims = computed(() => {
  const frame = scratch.dataset.value?.frame;
  if (!frame) return "";
  const columns = Object.keys(frame);
  return `${frame[columns[0]!]?.length ?? 0} × ${columns.length}`;
});

async function useDemo(demo: DemoDataset): Promise<void> {
  pickerOpen.value = false;
  void ensurePersisted();
  await scratch.setDataset({
    id: crypto.randomUUID(),
    name: demo.name,
    source: "demo",
    createdAt: Date.now(),
    frame: demo.frame,
    types: demo.types,
  });
}

async function pickFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  pickerOpen.value = false;
  flow.start(file.name, await file.text());
  importing.value = true;
}

async function commitUpload(): Promise<void> {
  void ensurePersisted();
  await flow.commit();
  importing.value = false;
}

// --- the card ----------------------------------------------------------
async function patchOptions(options: AnalysisOptions): Promise<void> {
  void ensurePersisted();
  await scratch.patch({ options });
}

// --- the two exits (Q11/Q6) --------------------------------------------
const menuOpen = ref(false);
const added = ref(false);

function saveFile(): void {
  menuOpen.value = false;
  const blob = new Blob([serializeProject(scratch.buildFile())], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = projectFileName(tool.label);
  anchor.click();
  URL.revokeObjectURL(url);
}

async function addToNotebook(): Promise<void> {
  if (!props.project || !scratch.analysis.value) return;
  await addScratchToNotebook(scratch, createWorkspace(props.project.dbName));
  added.value = true;
  setTimeout(() => {
    added.value = false;
  }, 2500);
}
</script>

<template>
  <div class="workbench">
    <ShellBar active="gallery">
      <button class="back" title="Back to the gallery" @click="go({ view: 'gallery' })">
        ‹
      </button>
      <span class="crumb">{{ tool.label }}</span>
      <span class="spacer"></span>
      <div class="more">
        <button class="dots" title="More" @click="menuOpen = !menuOpen">···</button>
        <div v-if="menuOpen" class="backdrop" @click="menuOpen = false" />
        <div v-if="menuOpen" class="menu">
          <button class="menu-item" @click="saveFile">Save as file…</button>
        </div>
      </div>
    </ShellBar>

    <div class="scroll">
      <div v-if="ready" class="wdoc">
        <ImportDialog
          v-if="importing"
          :flow="flow"
          @commit="commitUpload"
          @cancel="importing = false"
        />

        <div class="grid">
          <div class="note">
            <textarea
              v-if="editingNote"
              ref="noteArea"
              v-model="noteDraft"
              rows="2"
              placeholder="Write a note about this analysis — markdown works."
              @blur="closeNote"
            ></textarea>
            <div
              v-else-if="scratch.note.value.trim() !== ''"
              class="preview"
              @click="openNote"
              v-html="renderMarkdown(scratch.note.value)"
            ></div>
            <div v-else class="preview placeholder" @click="openNote">
              Add a note…
            </div>
          </div>

          <aside
            v-if="tool.needsDataset ? !!scratch.dataset.value : wantsData"
            class="slot"
          >
            <p class="pcap">Data</p>
            <template v-if="scratch.dataset.value">
              <div class="ds">{{ scratch.dataset.value.name }}</div>
              <div class="dim">{{ datasetDims }}</div>
              <button class="swap" @click="pickerOpen = !pickerOpen">Replace data…</button>
            </template>
            <template v-else>
              <div class="dim">No dataset yet.</div>
              <button class="swap" @click="pickerOpen = !pickerOpen">Pick data…</button>
            </template>
            <div v-if="pickerOpen" class="picker">
              <button
                v-for="demo in demos"
                :key="demo.name"
                class="menu-item"
                @click="useDemo(demo)"
              >
                {{ demo.name }}
              </button>
              <label class="menu-item">
                Upload CSV…
                <input type="file" accept=".csv,text/csv" @change="pickFile" />
              </label>
            </div>
          </aside>
        </div>

        <div v-if="tool.needsDataset && !scratch.dataset.value" class="empty">
          <p>This tool needs data. Pick a demo dataset, or upload a CSV file.</p>
          <div class="choices">
            <button
              v-for="demo in demos"
              :key="demo.name"
              class="choice"
              @click="useDemo(demo)"
            >
              {{ demo.name }}
            </button>
            <label class="choice">
              Upload CSV…
              <input type="file" accept=".csv,text/csv" @change="pickFile" />
            </label>
          </div>
        </div>

        <component
          :is="card"
          v-else-if="scratch.analysis.value"
          layout="beside"
          :frame="scratch.dataset.value?.frame"
          :saved="scratch.analysis.value.options"
          :height="520"
          @change="patchOptions"
        />

        <div v-if="scratch.analysis.value" class="grid foot">
          <span v-if="added" class="added">Added to your notebook.</span>
          <span v-else></span>
          <button class="primary" @click="addToNotebook">Add to notebook…</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.workbench {
  height: 100vh;
  display: flex;
  flex-direction: column;
}
.back {
  font: inherit;
  font-size: 18px;
  line-height: 1;
  color: var(--ink2);
  background: none;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 2px 10px 4px;
  cursor: pointer;
}
.back:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.crumb {
  font-size: 15px;
  font-weight: 600;
}
.spacer {
  flex: 1;
}
.more {
  position: relative;
}
.dots {
  font: inherit;
  font-size: 14px;
  letter-spacing: 0.06em;
  color: var(--ink2);
  background: none;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 4px 10px;
  cursor: pointer;
}
.dots:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
}
.menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 41;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.12);
  padding: 4px;
}
.menu-item {
  display: block;
  width: 100%;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--ink2);
  background: none;
  border: none;
  border-radius: 4px;
  padding: 4px 10px;
  white-space: nowrap;
  cursor: pointer;
}
.menu-item:hover {
  background: var(--fill-lite);
  color: var(--ink);
}
.menu-item input {
  display: none;
}
.scroll {
  flex: 1;
  overflow-y: auto;
}
.wdoc {
  max-width: 1060px;
  margin: 0 auto;
  padding: 24px 24px 96px;
}
/* The rows above and below the card share its "beside" column spec, so
   the data slot, the card's controls, and the exit button read as one
   right-hand panel. */
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 240px;
  column-gap: 16px;
  align-items: start;
  margin-bottom: 12px;
}
.grid.foot {
  margin-top: 12px;
  align-items: center;
}
.note textarea {
  width: 100%;
  font-family: var(--font-mono);
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 10px 12px;
  resize: vertical;
}
.preview {
  min-height: 24px;
  cursor: text;
  padding: 2px 0;
}
.preview.placeholder {
  color: var(--ink2);
  font-style: italic;
}
.slot {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  position: relative;
}
.pcap {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--ink2);
  margin: 0 0 6px;
}
.ds {
  font-size: 14px;
  font-weight: 600;
}
.dim {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--ink2);
  margin-bottom: 8px;
}
.swap {
  font: inherit;
  font-size: 12px;
  color: var(--ink2);
  background: none;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 3px 8px;
  cursor: pointer;
}
.swap:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.picker {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  left: 0;
  z-index: 30;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.12);
  padding: 4px;
}
.empty {
  background: var(--surface);
  border: 1px dashed var(--line);
  border-radius: 10px;
  padding: 40px 24px;
  text-align: center;
  color: var(--ink2);
}
.choices {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}
.choice {
  font: inherit;
  font-size: 13px;
  color: var(--ink);
  background: none;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 6px 14px;
  cursor: pointer;
}
.choice:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.choice input {
  display: none;
}
.added {
  font-size: 13px;
  color: var(--accent);
  justify-self: end;
  margin-right: 12px;
}
.primary {
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--surface);
  background: var(--accent);
  border: none;
  border-radius: 6px;
  padding: 8px 12px;
  cursor: pointer;
}
.primary:hover {
  filter: brightness(1.08);
}
.grid.foot > span:first-child {
  justify-self: end;
  margin-right: 12px;
}
</style>

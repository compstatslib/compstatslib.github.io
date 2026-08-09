<script setup lang="ts">
// One tool, full attention (PLAN-003 slice 4). The note and the dataviz
// present as one fused unit; underneath they are two standard cells in
// this tool's hidden scratch (Q13). Data lives in a left panel (Q18): the
// single slot (Q15), the demo list that is one click at first open (Q18g),
// the column pickers, and the edited notice with its reset. A load
// replaces the plot's points and records the origin; the card itself only
// edits points. The right column holds the card's controls (layout
// "beside", Q5) and the "Add to notebook…" exit; "Save as file…" waits in
// the quiet ··· menu (Q11). Leaving loses nothing: the scratch persists
// per tool (Q3/Q12).
import { computed, nextTick, onMounted, ref, watch } from "vue";
import type { ProjectEntry } from "../data/projects";
import { createWorkspace, type StoredDataset, type Workspace } from "../data/workspace";
import { createImportFlow } from "../data/importFlow";
import { createPersistenceGuard } from "../data/persistence";
import { demoDatasets, type DemoDataset } from "../data/demos";
import { projectFileName, serializeProject } from "../data/projectFile";
import { renderMarkdown } from "../notebook/markdown";
import { addScratchToNotebook, createToolScratch } from "../tools/scratch";
import {
  defaultLoadColumns,
  loadColumnChoices,
  loadedPointsOptions,
  type Load2dToolId,
} from "../tools/load2d";
import type { PointsOrigin } from "../tools/points";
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

// The left Data panel serves every data-capable tool (Q18f): the 2D models
// load points through it, the 3D tools keep their live binding in it.
const is2d = tool.group === "models2d";
const hasDataPanel = is2d || tool.needsDataset;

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

// --- the data panel (Q15/Q18) ------------------------------------------
// One way in, always visible: the demo list and the CSV upload stay at the
// top of the panel in every state; the loaded dataset shows below them.
const demos = demoDatasets().filter((demo) => tool.canUse(demo.frame));
const importing = ref(false);

const options = computed(
  () => scratch.analysis.value?.options as
    | { points?: readonly unknown[]; origin?: PointsOrigin }
    | undefined,
);
const origin = computed(() => options.value?.origin);
const pointCount = computed(() => options.value?.points?.length ?? 0);

// The clicks that have no other copy (Q18c): a pure sketch about to be
// replaced, or the points added after a load.
const clicksAtRisk = computed(() => {
  if (!is2d || pointCount.value === 0) return 0;
  if (origin.value === undefined) return pointCount.value;
  return origin.value.edited;
});

const columnChoices = computed(() => {
  const frame = scratch.dataset.value?.frame;
  if (!is2d || frame === undefined) return undefined;
  return loadColumnChoices(props.toolId as Load2dToolId, frame);
});
const loadedColumns = computed(() => {
  const frame = scratch.dataset.value?.frame;
  if (!is2d || frame === undefined) return undefined;
  if (origin.value) return { x: origin.value.x, y: origin.value.y };
  return defaultLoadColumns(props.toolId as Load2dToolId, frame);
});

// An action that would discard clicks waits here for the user's yes (Q18c).
const pending = ref<{ label: string; run: () => Promise<void> } | null>(null);

async function guarded(label: string, run: () => Promise<void>): Promise<void> {
  if (clicksAtRisk.value > 0) {
    pending.value = { label, run };
    return;
  }
  await run();
}

async function confirmPending(): Promise<void> {
  const action = pending.value;
  pending.value = null;
  if (action) await action.run();
}

async function loadDataset(dataset: StoredDataset, x?: string, y?: string): Promise<void> {
  void ensurePersisted();
  await scratch.setDataset(dataset);
  if (!is2d) return;
  const current = scratch.analysis.value?.options as AnalysisOptions;
  const loaded = loadedPointsOptions(
    props.toolId as Load2dToolId,
    current as { points: readonly { x: number; y: number }[]; origin?: PointsOrigin },
    { name: dataset.name, frame: dataset.frame },
    x,
    y,
  );
  await scratch.patch({ options: loaded as AnalysisOptions });
}

// The import flow's only sink is the scratch's single slot: a commit
// replaces the tool's dataset (and for a 2D model loads its points).
const slotSink = {
  saveDataset: (dataset: StoredDataset) => loadDataset(dataset),
} as unknown as Workspace;
const flow = createImportFlow(slotSink);

const datasetDims = computed(() => {
  const frame = scratch.dataset.value?.frame;
  if (!frame) return "";
  const columns = Object.keys(frame);
  return `${frame[columns[0]!]?.length ?? 0} × ${columns.length}`;
});

const loadHint = computed(() => {
  if (scratch.dataset.value) return "Replace the data on the plot:";
  return is2d
    ? "Click to add data points,\nor load data:"
    : "Pick a dataset to plot:";
});

async function useDemo(demo: DemoDataset): Promise<void> {
  await guarded(`load ${demo.name}`, () =>
    loadDataset({
      id: crypto.randomUUID(),
      name: demo.name,
      source: "demo",
      createdAt: Date.now(),
      frame: demo.frame,
      types: demo.types,
    }),
  );
}

async function pickFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  flow.start(file.name, await file.text());
  importing.value = true;
}

// An upload lands on the plot like any other load, so it asks the same
// question first (Q18c). The dialog closes on its own button; the ask waits
// in the panel, where every other ask waits. "Keep" drops the parsed file.
async function commitUpload(): Promise<void> {
  importing.value = false;
  await guarded("load the uploaded file", async () => {
    void ensurePersisted();
    await flow.commit();
  });
}

async function repickColumn(role: "x" | "y", event: Event): Promise<void> {
  const value = (event.target as HTMLSelectElement).value;
  const dataset = scratch.dataset.value;
  const columns = loadedColumns.value;
  if (!dataset || !columns) return;
  const next = { ...columns, [role]: value };
  await guarded(`load ${dataset.name}`, () =>
    loadDataset(dataset, next.x, next.y),
  );
}

// Clicked points and a loaded dataset are one thing to the user — a click on
// a loaded plot adds a data point — so one control drops both. The emptied
// options travel through patchOptions, which empties the slot behind them.
async function clearData(): Promise<void> {
  const current = scratch.analysis.value?.options;
  if (!current) return;
  await patchOptions({ ...current, points: [], origin: undefined } as AnalysisOptions);
}

async function reloadFromData(): Promise<void> {
  const dataset = scratch.dataset.value;
  if (!dataset || !origin.value) return;
  const { x, y } = origin.value;
  await guarded(`reload ${dataset.name}`, () => loadDataset(dataset, x, y));
}

// --- the card ----------------------------------------------------------
async function patchOptions(options: AnalysisOptions): Promise<void> {
  void ensurePersisted();
  await scratch.patch({ options });
  // "Clear data" empties the plot and drops the origin (Q18); the loaded
  // dataset has nothing on the plot left, so the slot empties with it and
  // the panel returns to its first-open state.
  const next = options as { points?: readonly unknown[]; origin?: PointsOrigin };
  if (
    is2d &&
    scratch.dataset.value &&
    (next.points?.length ?? 0) === 0 &&
    next.origin === undefined
  ) {
    await scratch.clearDataset();
  }
}

// The card renders unless a data tool still waits for its dataset; the
// Settings caption over its controls column follows the same rule.
const cardShown = computed(
  () =>
    scratch.analysis.value !== undefined &&
    !(tool.needsDataset && !scratch.dataset.value),
);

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
    <ShellBar active="gallery" />

    <div class="scroll">
      <div class="wdoc" :class="{ wide: hasDataPanel }">
        <!-- The open tool is the document, so its name and its menu sit on
             the page, not in the header (user, 2026-08-09). The header says
             where you are in the site. This says what you have open. -->
        <header class="doc-head">
          <button class="back" @click="go({ view: 'gallery' })">‹ Gallery</button>
          <span class="crumb">{{ tool.label }}</span>
          <span class="spacer"></span>
          <div class="more">
            <button class="dots" title="More" @click="menuOpen = !menuOpen">···</button>
            <div v-if="menuOpen" class="backdrop" @click="menuOpen = false" />
            <div v-if="menuOpen" class="menu">
              <button class="menu-item" @click="saveFile">Save as file…</button>
            </div>
          </div>
        </header>

        <template v-if="ready">
        <ImportDialog
          v-if="importing"
          :flow="flow"
          @commit="commitUpload"
          @cancel="importing = false"
        />

        <div :class="{ cols: hasDataPanel }">
          <aside v-if="hasDataPanel" class="datapanel">
            <p class="pcap">Data</p>

            <p class="hint">{{ loadHint }}</p>
            <button
              v-for="demo in demos"
              :key="demo.name"
              class="way"
              @click="useDemo(demo)"
            >
              {{ demo.name }}
            </button>
            <label class="way upload">
              Upload CSV…
              <input type="file" accept=".csv,text/csv" @change="pickFile" />
            </label>

            <div v-if="scratch.dataset.value" class="loaded">
              <p class="pcap">Loaded</p>
              <div class="slot">
                <div class="ds">{{ scratch.dataset.value.name }}</div>
                <div class="dim">{{ datasetDims }}</div>
              </div>
              <template v-if="is2d && columnChoices && loadedColumns">
                <label class="col">
                  x
                  <select :value="loadedColumns.x" @change="repickColumn('x', $event)">
                    <option v-for="name in columnChoices.x" :key="name">{{ name }}</option>
                  </select>
                </label>
                <label class="col">
                  y
                  <select :value="loadedColumns.y" @change="repickColumn('y', $event)">
                    <option v-for="name in columnChoices.y" :key="name">{{ name }}</option>
                  </select>
                </label>
                <template v-if="origin && origin.edited > 0">
                  <div class="edited">
                    <b>Edited</b> — {{ origin.edited }}
                    {{ origin.edited === 1 ? "point" : "points" }} added by click.
                  </div>
                  <button class="linkbtn" @click="reloadFromData">
                    Reload from data
                  </button>
                </template>
              </template>
            </div>

            <div v-if="is2d && (pointCount > 0 || scratch.dataset.value)" class="clearrow">
              <button class="action" @click="clearData">Clear data</button>
            </div>

            <div v-if="pending" class="confirm">
              <p>
                Discard {{ clicksAtRisk }} clicked
                {{ clicksAtRisk === 1 ? "point" : "points" }}?
              </p>
              <div class="row">
                <button class="danger" @click="confirmPending">Discard</button>
                <button class="keep" @click="pending = null">Keep</button>
              </div>
            </div>
          </aside>

          <div class="main">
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
              <p v-if="cardShown" class="pcap scap">Settings</p>
            </div>

            <div v-if="tool.needsDataset && !scratch.dataset.value" class="empty">
              <p>This tool needs data. Pick a demo dataset in the Data panel, or upload a CSV file.</p>
            </div>

            <component
              :is="card"
              v-else-if="scratch.analysis.value"
              layout="beside"
              :frame="tool.needsDataset ? scratch.dataset.value?.frame : undefined"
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
        </template>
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
/* The document header: which tool you have open, on the page. */
.doc-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 0 0 18px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-soft);
}
.back {
  font: inherit;
  font-size: var(--fs-sm);
  line-height: 1;
  color: var(--ink2);
  background: none;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 6px 10px;
  cursor: pointer;
}
.back:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.crumb {
  font-size: 26px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.spacer {
  flex: 1;
}
.more {
  position: relative;
}
.dots {
  font: inherit;
  font-size: var(--fs-base);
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
  font-size: var(--fs-md);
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
/* The data panel needs its own column (Q18): widen the document so the
   plot keeps its size between the two panels. */
.wdoc.wide {
  max-width: 1280px;
}
.cols {
  display: grid;
  grid-template-columns: 186px minmax(0, 1fr);
  column-gap: 16px;
  align-items: start;
}
/* The rows above and below the card share its "beside" column spec, so
   the card's controls and the exit button read as one right-hand panel. */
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
  font-size: var(--fs-base);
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
.datapanel {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  position: sticky;
  top: 0;
}
.pcap {
  font-family: var(--font-mono);
  font-size: var(--fs-cap);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--ink2);
  margin: 0 0 6px;
}
/* The controls caption sits level with the Data caption, whose panel
   pushes its text down by border + padding. */
.scap {
  margin-top: 11px;
}
.slot {
  background: var(--fill-lite);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 8px 10px;
}
.ds {
  font-size: var(--fs-base);
  font-weight: 600;
}
.dim {
  font-family: var(--font-mono);
  font-size: var(--fs-xs);
  color: var(--ink2);
}
.loaded {
  border-top: 1px solid var(--line);
  margin-top: 12px;
  padding-top: 10px;
}
.hint {
  font-size: var(--fs-sm);
  color: var(--ink2);
  margin: 0 0 8px;
  white-space: pre-line;
}
/* The ways in (Q18g): every usable demo listed at once, upload under them. */
.way {
  display: block;
  width: 100%;
  font: inherit;
  font-size: var(--fs-md);
  text-align: left;
  color: var(--accent);
  background: none;
  border: none;
  border-radius: 4px;
  padding: 4px 6px;
  cursor: pointer;
}
.way:hover {
  background: var(--fill-lite);
}
.way.upload {
  border-top: 1px solid var(--line);
  border-radius: 0 0 4px 4px;
  margin-top: 4px;
  padding-top: 8px;
}
.way input {
  display: none;
}
.col {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: var(--fs-md);
  color: var(--ink2);
  margin-top: 8px;
}
.col select {
  font: inherit;
  font-size: var(--fs-sm);
  max-width: 110px;
}
.edited {
  font-size: var(--fs-sm);
  color: var(--ink);
  border-top: 1px solid var(--line);
  margin-top: 10px;
  padding-top: 8px;
}
.edited b {
  color: var(--accent);
}
.linkbtn {
  font: inherit;
  font-size: var(--fs-sm);
  color: var(--accent);
  background: none;
  border: none;
  padding: 6px 0 0;
  cursor: pointer;
}
.linkbtn:hover {
  text-decoration: underline;
}
/* The panel's last word: it empties the plot and the slot together. A real
   button, like the sampling card's Reset — a link read as decoration. */
.clearrow {
  border-top: 1px solid var(--line);
  margin-top: 12px;
  padding-top: 10px;
}
.action {
  font: inherit;
  font-size: var(--fs-md);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 4px 10px;
  cursor: pointer;
}
.action:hover {
  background: var(--fill-lite);
}
.confirm {
  border: 1px solid var(--accent);
  border-radius: 6px;
  padding: 8px 10px;
  margin-top: 10px;
  font-size: var(--fs-sm);
}
.confirm p {
  margin: 0 0 8px;
}
.confirm .row {
  display: flex;
  gap: 8px;
}
.confirm button {
  font: inherit;
  font-size: var(--fs-sm);
  border-radius: 6px;
  padding: 3px 8px;
  cursor: pointer;
}
.confirm .danger {
  color: var(--surface);
  background: var(--accent);
  border: none;
}
.confirm .keep {
  color: var(--ink2);
  background: none;
  border: 1px solid var(--line);
}
.empty {
  background: var(--surface);
  border: 1px dashed var(--line);
  border-radius: 10px;
  padding: 40px 24px;
  text-align: center;
  color: var(--ink2);
}
.added {
  font-size: var(--fs-md);
  color: var(--accent);
  justify-self: end;
  margin-right: 12px;
}
.primary {
  font: inherit;
  font-size: var(--fs-md);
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

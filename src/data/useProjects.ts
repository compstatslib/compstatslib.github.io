import { ref, shallowRef, type InjectionKey, type Ref } from "vue";
import type { ProjectEntry, ProjectRegistry } from "./projects";
import { importProject, parseProjectFile } from "./projectFile";

const LAST_OPEN_KEY = "compstats.lastProjectId";

/** The subset of Storage the switcher needs; injected for tests. */
export interface PrefsLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ProjectSwitcher {
  /** All projects, most recently opened first. */
  readonly projects: Ref<ProjectEntry[]>;
  readonly current: Ref<ProjectEntry | undefined>;
  /** Why the last importText was refused; empty when it succeeded. */
  readonly importError: Ref<string>;
  /**
   * Opens last-open / most recent, but only when a notebook is already
   * stored. A first visitor gets nothing, because reading the registry
   * would create it (PLAN-008 slice 3).
   */
  init(): Promise<void>;
  /**
   * The open notebook, made on demand. This is the first write of a first
   * visit — "Add to notebook…" and the notebook page both come through
   * here — so the caller asks for durable storage around it (Q2).
   */
  ensureNotebook(): Promise<ProjectEntry>;
  open(id: string): Promise<void>;
  create(): Promise<void>;
  /**
   * Deletes a project and its data. Removing the open project first switches
   * to the most recent remaining project, or to a fresh blank one when none
   * remain (the same state a first run opens with).
   */
  remove(id: string): Promise<void>;
  /** Imports export-file text as a new project and opens it. */
  importText(text: string): Promise<boolean>;
  /** Renames the current project (write-through to the registry). */
  setTitle(title: string): Promise<void>;
}

/**
 * The root provides the switcher, because the workbench needs
 * `ensureNotebook()` and the workbench is not the notebook's parent.
 */
export const SwitcherKey: InjectionKey<ProjectSwitcher> = Symbol("switcher");

export function createProjectSwitcher(
  registry: ProjectRegistry,
  prefs: PrefsLike = localStorage,
): ProjectSwitcher {
  const projects = shallowRef<ProjectEntry[]>([]);
  const current = shallowRef<ProjectEntry | undefined>(undefined);
  const importError = ref("");

  async function refresh(): Promise<void> {
    projects.value = await registry.list();
  }

  async function open(id: string): Promise<void> {
    await registry.touch(id);
    await refresh();
    current.value = projects.value.find((p) => p.id === id);
    prefs.setItem(LAST_OPEN_KEY, id);
  }

  async function create(): Promise<void> {
    const entry = await registry.create();
    await open(entry.id);
  }

  /** Opens the last-open notebook, or the most recent. False when none. */
  async function openMostRecent(): Promise<boolean> {
    const lastId = prefs.getItem(LAST_OPEN_KEY);
    const entry =
      projects.value.find((p) => p.id === lastId) ?? projects.value[0];
    if (!entry) return false;
    await open(entry.id);
    return true;
  }

  return {
    projects,
    current,
    importError,
    async init() {
      // Probe before reading: list() would create the registry database,
      // and a visitor who only looked at the gallery must leave none.
      if (!(await registry.exists())) return;
      await registry.ensureAdopted();
      await refresh();
      await openMostRecent();
    },
    async ensureNotebook() {
      if (current.value) return current.value;
      await registry.ensureAdopted();
      await refresh();
      if (!(await openMostRecent())) await create();
      return current.value!;
    },
    open,
    create,
    async remove(id) {
      if (id === current.value?.id) {
        // Switch away before deleting so the shell remounts off the doomed
        // database; Dexie.delete then finds no open connection to fight.
        const next = projects.value.find((p) => p.id !== id);
        if (next) await open(next.id);
        else await create();
      }
      await registry.remove(id);
      await refresh();
    },
    async importText(text) {
      try {
        const entry = await importProject(parseProjectFile(text), registry);
        importError.value = "";
        await open(entry.id);
        return true;
      } catch (error) {
        importError.value = error instanceof Error ? error.message : String(error);
        return false;
      }
    },
    async setTitle(title) {
      const open = current.value;
      if (!open) return;
      await registry.setTitle(open.id, title);
      current.value = { ...open, title };
      await refresh();
    },
  };
}

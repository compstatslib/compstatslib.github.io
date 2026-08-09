import Dexie, { type EntityTable } from "dexie";
import { createWorkspace } from "./workspace";

/** A project as the registry lists it: one workspace database plus metadata. */
export interface ProjectEntry {
  readonly id: string;
  readonly dbName: string;
  readonly title: string;
  readonly createdAt: number;
  readonly openedAt: number;
}

interface MetaEntry {
  readonly key: string;
  readonly value: string;
}

type RegistryDb = Dexie & {
  projects: EntityTable<ProjectEntry, "id">;
  meta: EntityTable<MetaEntry, "key">;
};

export interface ProjectRegistry {
  /**
   * True when something is already stored: the registry itself, or the
   * legacy workspace that ensureAdopted() would take in. Any read of an
   * absent registry creates it, so a caller that must write nothing probes
   * with this first (PLAN-008 slice 3).
   */
  exists(legacyDbName?: string): Promise<boolean>;
  /**
   * One-shot adoption of the walking skeleton's single implicit workspace:
   * if the legacy database exists, register it as a project in place.
   */
  ensureAdopted(legacyDbName?: string): Promise<void>;
  /** All projects, most recently opened first. */
  list(): Promise<ProjectEntry[]>;
  get(id: string): Promise<ProjectEntry | undefined>;
  create(title?: string): Promise<ProjectEntry>;
  setTitle(id: string, title: string): Promise<void>;
  /** Marks a project as opened now (moves it to the front of list()). */
  touch(id: string): Promise<void>;
  /** Drops the registry entry and deletes the project's database. */
  remove(id: string): Promise<void>;
}

export function createProjectRegistry(
  name = "compstats-projects",
  now: () => number = Date.now,
): ProjectRegistry {
  const db = new Dexie(name) as RegistryDb;
  db.version(1).stores({ projects: "id, openedAt", meta: "key" });

  return {
    async exists(legacyDbName = "compstats") {
      return (await Dexie.exists(name)) || (await Dexie.exists(legacyDbName));
    },
    async ensureAdopted(legacyDbName = "compstats") {
      if (await db.meta.get("adopted")) return;
      // Probe before opening a workspace on the name — opening would create
      // the database on a fresh install.
      if (await Dexie.exists(legacyDbName)) {
        const title = (await createWorkspace(legacyDbName).getTitle()) ?? "";
        const at = now();
        await db.projects.put({
          id: crypto.randomUUID(),
          dbName: legacyDbName,
          title,
          createdAt: at,
          openedAt: at,
        });
      }
      await db.meta.put({ key: "adopted", value: "true" });
    },
    list: () => db.projects.orderBy("openedAt").reverse().toArray(),
    get: (id) => db.projects.get(id),
    async create(title = "") {
      const at = now();
      const entry: ProjectEntry = {
        id: crypto.randomUUID(),
        dbName: `compstats-p-${crypto.randomUUID()}`,
        title,
        createdAt: at,
        openedAt: at,
      };
      await db.projects.put(entry);
      return entry;
    },
    async setTitle(id, title) {
      await db.projects.update(id, { title });
    },
    async touch(id) {
      await db.projects.update(id, { openedAt: now() });
    },
    async remove(id) {
      const entry = await db.projects.get(id);
      if (!entry) return;
      await db.projects.delete(id);
      await Dexie.delete(entry.dbName);
    },
  };
}

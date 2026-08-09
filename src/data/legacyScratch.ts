import Dexie from "dexie";
import { toolList } from "../tools/registry";

/**
 * Every database name a tool ever wrote: one per tool, plus the two ids the
 * Q17 merge retired. The list is written out instead of read from
 * `indexedDB.databases()`, which Firefox does not implement.
 */
export const legacyScratchNames: readonly string[] = [
  ...toolList.map((tool) => `compstats-t-${tool.id}`),
  "compstats-t-pcaSandbox",
  "compstats-t-logitSandbox",
];

/**
 * Deletes the databases the tools wrote before PLAN-008 slice 2, and
 * returns how many it found. A tool holds its work in memory now, so these
 * are dead weight in the reader's browser.
 *
 * The sweep is silent (PLAN-008 Q3). The app went live on the same day the
 * rule changed, so the only databases that can exist are on the developer's
 * own machines, and a notice would explain a loss that nobody has.
 */
export async function sweepToolDatabases(): Promise<number> {
  let found = 0;
  for (const name of legacyScratchNames) {
    if (!(await Dexie.exists(name))) continue;
    found += 1;
    await Dexie.delete(name);
  }
  return found;
}

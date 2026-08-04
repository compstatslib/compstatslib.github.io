// Test environment: a DOM via happy-dom, and IndexedDB via fake-indexeddb
// (Dexie needs indexedDB + IDBKeyRange on the global). fake-indexeddb is
// assigned after registration so it wins over any happy-dom stub.
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { IDBKeyRange, indexedDB } from "fake-indexeddb";

GlobalRegistrator.register();
Object.assign(globalThis, { indexedDB, IDBKeyRange });

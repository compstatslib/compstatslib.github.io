import { shallowRef, type Ref } from "vue";
import type { StoredDataset, Workspace } from "./workspace";

export interface DatasetList {
  readonly datasets: Ref<StoredDataset[]>;
  refresh(): Promise<void>;
  rename(id: string, name: string): Promise<void>;
  remove(id: string): Promise<void>;
}

/** Reactive view of the workspace's datasets for the data drawer. */
export function createDatasetList(workspace: Workspace): DatasetList {
  const datasets = shallowRef<StoredDataset[]>([]);
  async function refresh(): Promise<void> {
    datasets.value = await workspace.listDatasets();
  }
  return {
    datasets,
    refresh,
    async rename(id, name) {
      await workspace.renameDataset(id, name);
      await refresh();
    },
    async remove(id) {
      await workspace.deleteDataset(id);
      await refresh();
    },
  };
}

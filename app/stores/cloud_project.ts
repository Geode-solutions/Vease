// Local imports
import type { CloudProject } from "@vease/composables/cloud_projects";

type CloudDialog = "open" | "save" | "share" | "conflict";

// The cloud project of the open data, kept in memory only: it goes in no project file
const useCloudProjectStore = defineStore("cloudProject", () => {
  // The one "Save to cloud" overwrites
  const current = ref<CloudProject>();
  const dialog = ref<CloudDialog>();
  // Counts the unlinks: a load links its project only when none came after its own
  let unlinks = 0;

  function setCurrent(project: CloudProject): void {
    current.value = project;
  }

  function clear(): void {
    current.value = undefined;
    unlinks += 1;
  }

  // To call just before the data is replaced, then call the result once it is loaded
  function startLoad(): (project?: CloudProject) => void {
    clear();
    const ownUnlink = unlinks;
    return (project) => {
      if (project !== undefined && ownUnlink === unlinks) {
        setCurrent(project);
      }
    };
  }

  return { current, dialog, setCurrent, clear, startLoad };
});

export type { CloudDialog };
export { useCloudProjectStore };

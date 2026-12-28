// Local imports
import type { CloudProject } from "@vease/composables/cloud_projects";

type CloudDialog = "open" | "save" | "share" | "conflict";

/* The cloud project of the open data, kept in memory only: it goes in no project file. It is the one
   "Save to cloud" overwrites, so it is only set when the data is surely that project's */
const useCloudProjectStore = defineStore("cloudProject", () => {
  const current = ref<CloudProject>();
  const dialog = ref<CloudDialog>();
  let runningLoads = 0;
  let unlinks = 0;
  let accountChanges = 0;

  function setCurrent(project: CloudProject): void {
    current.value = project;
  }

  function clear(): void {
    current.value = undefined;
    unlinks += 1;
  }

  // For a sign out, or another account signing in
  function forgetAccount(): void {
    accountChanges += 1;
    clear();
    dialog.value = undefined;
  }

  // To take when an action starts: false once the account changed since
  function accountCheck(): () => boolean {
    const startChanges = accountChanges;
    return () => startChanges === accountChanges;
  }

  /* To take before an action that ends by linking a project, such as a save: the result links it,
     unless a load was running, or since then one started or the account changed */
  function linkLater(): (project: CloudProject) => void {
    const startUnlinks = unlinks;
    const wasIdle = runningLoads === 0;
    return (project) => {
      if (wasIdle && startUnlinks === unlinks) {
        setCurrent(project);
      }
    };
  }

  /* Every load of a project goes through here. Overlapping loads can leave the data of either one, or
     a mix: none of them links */
  async function trackLoad(load: () => Promise<unknown>, project?: CloudProject): Promise<void> {
    clear();
    const link = linkLater();
    runningLoads += 1;
    try {
      await load();
    } finally {
      runningLoads -= 1;
    }
    if (project !== undefined) {
      link(project);
    }
  }

  return { current, dialog, setCurrent, clear, forgetAccount, accountCheck, linkLater, trackLoad };
});

export type { CloudDialog };
export { useCloudProjectStore };

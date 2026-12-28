// Local imports
import type { CloudProject } from "@vease/composables/cloud_projects";

type CloudDialog = "open" | "save" | "share" | "conflict";

/* The cloud project of the open data, kept in memory only: it goes in no project file. It is the one
   "Save to cloud" overwrites, so it is only set when the data is surely that project's */
// oxlint-disable-next-line max-lines-per-function
const useCloudProjectStore = defineStore("cloudProject", () => {
  const current = ref<CloudProject>();
  const dialog = ref<CloudDialog>();
  // The project the conflict dialog is about: another one can be open by then
  const conflict = ref<CloudProject>();
  // The project the share dialog is about: any owned one, open or not
  const shared = ref<CloudProject>();
  // What the save dialog explains the next time it opens
  const saveNotice = ref<string>();
  // One save at a time, wherever it is started from
  const saving = ref(false);
  const runningLoads = ref(0);
  // A project is being loaded, from the cloud or not
  const loading = computed(() => runningLoads.value > 0);
  let dataChanges = 0;
  let links = 0;
  let accountChanges = 0;

  /* At once, never after an await: the open data can be another one by then. Use linkLater there.
     The links taken before are dropped */
  function setCurrent(project: CloudProject): void {
    links += 1;
    current.value = project;
  }

  /* For the answer of a change of access: it can carry a version someone else saved since this one was
     opened. That version is not the one of the open data: with it, the next save would overwrite
     their work without a conflict. The links are kept: a save can be running */
  function updateAccess({ id, level, via, members, ownerEmail }: CloudProject): void {
    if (current.value?.id === id) {
      current.value = { ...current.value, level, via, members, ownerEmail };
    }
  }

  function clear(): void {
    current.value = undefined;
    dataChanges += 1;
  }

  // For a sign out, or another account signing in
  function forgetAccount(): void {
    accountChanges += 1;
    clear();
    dialog.value = undefined;
    conflict.value = undefined;
    shared.value = undefined;
    saveNotice.value = undefined;
  }

  // To take when an action starts: false once the account changed since
  function accountCheck(): () => boolean {
    const startChanges = accountChanges;
    return () => startChanges === accountChanges;
  }

  /* To take when an action on the open data starts: false when a load was running, or since then one
     started or the account changed */
  function dataCheck(): () => boolean {
    const startChanges = dataChanges;
    const wasIdle = !loading.value;
    return () => wasIdle && startChanges === dataChanges;
  }

  /* To take before an action that ends by linking a project, such as a save: the result links it,
     unless the open data changed or another project was linked since. `apply` replaces the linking */
  function linkLater(): (project: CloudProject, apply?: (linkable: CloudProject) => void) => void {
    const isDataUnchanged = dataCheck();
    const startLinks = links;
    return (project, apply = setCurrent) => {
      if (isDataUnchanged() && startLinks === links) {
        apply(project);
      }
    };
  }

  /* Every load of a project goes through here. Overlapping loads can leave the data of either one, or
     a mix: none of them links. `refuseLink` is called in place of linking a project that would be */
  async function trackLoad(
    load: () => Promise<unknown>,
    project?: CloudProject,
    refuseLink?: () => void,
  ): Promise<void> {
    clear();
    const link = linkLater();
    runningLoads.value += 1;
    try {
      await load();
    } finally {
      runningLoads.value -= 1;
    }
    if (project !== undefined) {
      link(project, refuseLink);
    }
  }

  return {
    current,
    dialog,
    conflict,
    shared,
    saveNotice,
    saving,
    loading,
    setCurrent,
    updateAccess,
    clear,
    forgetAccount,
    accountCheck,
    dataCheck,
    linkLater,
    trackLoad,
  };
});

export type { CloudDialog };
export { useCloudProjectStore };

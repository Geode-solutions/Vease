// Third party imports
import { flushPromises } from "@vue/test-utils";

// Local imports
import { mountDialog, savedVersion } from "@vease_tests/utils/cloud_dialogs_harness";
import type { CloudProject } from "@vease/composables/cloud_projects";
import ConflictDialog from "@vease/components/CloudProjects/ConflictDialog.vue";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

const SHOWN = 5;
const NEXT = 6;

function newerVersion(version: number, updatedByEmail: string): CloudProject {
  return { ...savedVersion(version), updatedByEmail };
}

const NEWER = newerVersion(SHOWN, "paul@client.example");

// The open project is version 2, a newer one is in the cloud
async function openDialog(): Promise<void> {
  const store = useCloudProjectStore();
  store.setCurrent(savedVersion(2));
  store.conflict = savedVersion(2);
  store.dialog = "conflict";
  await mountDialog(ConflictDialog);
}

async function loadBehind(project?: CloudProject): Promise<void> {
  await useCloudProjectStore().trackLoad(async () => {
    await Promise.resolve();
  }, project);
  await flushPromises();
}

export { NEWER, NEXT, SHOWN, loadBehind, newerVersion, openDialog };

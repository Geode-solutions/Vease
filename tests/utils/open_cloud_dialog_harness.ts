// Local imports
import { PROJECT, answerJson } from "@vease_tests/utils/cloud_projects_harness";
import OpenDialog from "@vease/components/CloudProjects/OpenDialog.vue";
import { mountDialog } from "@vease_tests/utils/cloud_dialogs_harness";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

const SIZE = 2_202_010;
const MINE = { ...PROJECT, size: SIZE };
const SHARED = { ...PROJECT, id: "shared", name: "Shared model", via: "person" };
const COMPANY = { ...PROJECT, id: "company", name: "Company model", via: "company" };

// Mounts the dialog open: the test answers the list
async function mountOpenDialog(): Promise<void> {
  useCloudProjectStore().dialog = "open";
  await mountDialog(OpenDialog);
}

async function openDialogWith(projects: unknown[]): Promise<void> {
  answerJson({ projects });
  await mountOpenDialog();
}

export { COMPANY, MINE, SHARED, mountOpenDialog, openDialogWith };

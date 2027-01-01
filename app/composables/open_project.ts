import type { ComputedRef, Ref } from "vue";
import { exportProject, loadProject } from "@ogw_front/composables/project_manager";
import type { CheckedProject } from "@ogw_front/utils/project_file/types";
import type { CloudProject } from "@vease/composables/cloud_projects";
import { ProjectFileError } from "@ogw_front/utils/project_file/errors";
import { readProjectFile } from "@ogw_front/composables/project_manager_helpers/read";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useDataStore } from "@ogw_front/stores/data";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

type SaveChoice = "save" | "discard" | "cancel";

const SKIPPED_DATA_WARNING =
  "This project contains data this version of Vease doesn't know. Saving it to the cloud will create a new project, so the original stays complete.";

// One question for the whole app: the dialog in the top bar answers it
const pendingChoice = ref(false);
// The files being opened, from their reading to the end of their load
const runningOpens = ref(0);
const isOpening = computed(() => runningOpens.value > 0);
let answer: ((choice: SaveChoice) => void) | undefined = undefined;

function choose(choice: SaveChoice): void {
  pendingChoice.value = false;
  const resolve = answer;
  answer = undefined;
  resolve?.(choice);
}

async function askSaveChoice(): Promise<SaveChoice> {
  // A question still open is dropped: the newest file is the one to open
  choose("cancel");
  const { promise, resolve } = Promise.withResolvers<SaveChoice>();
  answer = resolve;
  pendingChoice.value = true;
  const choice = await promise;
  return choice;
}

// False when the save failed: the export already shows its error
async function saved(): Promise<boolean> {
  try {
    await exportProject();
    return true;
  } catch {
    return false;
  }
}

async function shouldLoad(): Promise<boolean> {
  if (useDataStore().items.length === 0) {
    return true;
  }
  const choice = await askSaveChoice();
  if (choice === "cancel") {
    return false;
  }
  if (choice === "save") {
    return saved();
  }
  return true;
}

// Undefined when the file is refused: its error is shown and nothing changes
async function readProject(file: File): Promise<CheckedProject | undefined> {
  try {
    const project = await readProjectFile(file);
    return project;
  } catch (error) {
    if (error instanceof ProjectFileError) {
      useFeedbackStore().add_error(0, "", "Project import", error.message);
      return undefined;
    }
    throw error;
  }
}

function warnSkippedData(): void {
  useFeedbackStore().add_warning(SKIPPED_DATA_WARNING);
}

/* Saving over a cloud project whose data was partly skipped would erase that part for good: such a
   project is not linked, and the user is told why */
function linkRefusal({ skipped }: CheckedProject): (() => void) | undefined {
  if (skipped.length === 0) {
    return undefined;
  }
  return warnSkippedData;
}

async function openFile(file: File, cloudProject?: CloudProject): Promise<boolean> {
  const cloudProjectStore = useCloudProjectStore();
  // Taken before the save question: the account can change while it waits
  const isSameAccount = cloudProjectStore.accountCheck();
  const project = await readProject(file);
  if (project === undefined || !(await shouldLoad())) {
    return false;
  }
  // The open panels act on the data being replaced
  useUserInterfaceStore().closeAllDrawers();
  const linked = isSameAccount() ? cloudProject : undefined;
  await cloudProjectStore.trackLoad(
    async () => {
      await loadProject(file, project);
    },
    linked,
    linkRefusal(project),
  );
  return true;
}

// Opens a project in place of the open one, offering to save it first. True once loaded.
// The cloud project is the one the file comes from: a local file has none
async function openProject(file: File, cloudProject?: CloudProject): Promise<boolean> {
  runningOpens.value += 1;
  try {
    return await openFile(file, cloudProject);
  } finally {
    runningOpens.value -= 1;
  }
}

function useOpenProject(): {
  openProject: (file: File, cloudProject?: CloudProject) => Promise<boolean>;
  pendingChoice: Ref<boolean>;
  // True while a file is read, asked about, or loaded
  isOpening: ComputedRef<boolean>;
  choose: (choice: SaveChoice) => void;
} {
  return { openProject, pendingChoice, isOpening, choose };
}

export type { SaveChoice };
export { useOpenProject };

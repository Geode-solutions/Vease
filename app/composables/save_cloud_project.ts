// Third party imports
import { errorMessage } from "@ogw_shared/utils/error_message";
import { useBackStore } from "@ogw_front/stores/back";
import { useFeedbackStore } from "@ogw_front/stores/feedback";

// Local imports
import {
  type CloudProject,
  CloudProjectError,
  type DataCheck,
  ProjectConflictError,
  useCloudProjects,
} from "@vease/composables/cloud_projects";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const ACCESS_LOST = "You can no longer save to this cloud project. Save it as a new one.";

// The user cannot save to the project any more: it was deleted, or their level changed
function isAccessLost(error: unknown): boolean {
  return (
    error instanceof CloudProjectError &&
    (error.status === HTTP_FORBIDDEN || error.status === HTTP_NOT_FOUND)
  );
}

interface UseSaveCloudProjectReturn {
  saveOpenProject: () => Promise<void>;
  createProject: (name: string) => Promise<boolean>;
  replaceVersion: (
    project: Pick<CloudProject, "id" | "version">,
    isDataUnchanged: DataCheck,
  ) => Promise<boolean>;
}

// oxlint-disable-next-line max-lines-per-function
function useSaveCloudProject(): UseSaveCloudProjectReturn {
  const cloudProjectStore = useCloudProjectStore();
  const backStore = useBackStore();
  const feedbackStore = useFeedbackStore();
  const { create, save } = useCloudProjects();

  // True once saved, false when another save already runs. The requests of the client are silent:
  // The back store counts the save as one, which shows the progress bar of the app
  async function run(send: () => Promise<CloudProject>): Promise<boolean> {
    if (cloudProjectStore.saving) {
      return false;
    }
    const link = cloudProjectStore.linkLater();
    cloudProjectStore.saving = true;
    backStore.start_request();
    try {
      link(await send());
    } finally {
      backStore.stop_request();
      cloudProjectStore.saving = false;
    }
    feedbackStore.add_success("Project saved to the cloud");
    return true;
  }

  async function createProject(name: string): Promise<boolean> {
    const isDataUnchanged = cloudProjectStore.dataCheck();
    const isSaved = await run(async () => {
      const project = await create(name, isDataUnchanged);
      return project;
    });
    return isSaved;
  }

  // The check is taken with the project to replace: only its own data may be sent
  async function replaceVersion(
    { id, version }: Pick<CloudProject, "id" | "version">,
    isDataUnchanged: DataCheck,
  ): Promise<boolean> {
    const isSaved = await run(async () => {
      const project = await save(id, version, isDataUnchanged);
      return project;
    });
    return isSaved;
  }

  // The dialogs are about the open project: once it changed, only the error is left to show
  function onDirectSaveFailure(error: unknown, isDataUnchanged: boolean): void {
    if (isDataUnchanged && error instanceof ProjectConflictError) {
      cloudProjectStore.dialog = "conflict";
    } else if (isDataUnchanged && isAccessLost(error)) {
      cloudProjectStore.saveNotice = ACCESS_LOST;
      cloudProjectStore.dialog = "save";
    } else {
      feedbackStore.add_error(0, "", "Save to cloud", errorMessage(error));
    }
  }

  // The menu entry: saves to the cloud project of the open data, or asks for the name of a new one
  async function saveOpenProject(): Promise<void> {
    const { current } = cloudProjectStore;
    if (current === undefined || current.level === "reader") {
      cloudProjectStore.dialog = "save";
      return;
    }
    const isDataUnchanged = cloudProjectStore.dataCheck();
    try {
      await replaceVersion(current, isDataUnchanged);
    } catch (error) {
      onDirectSaveFailure(error, isDataUnchanged());
    }
  }

  return { saveOpenProject, createProject, replaceVersion };
}

export { ACCESS_LOST, isAccessLost, useSaveCloudProject };

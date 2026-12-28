// Third party imports
import { errorMessage } from "@ogw_shared/utils/error_message";
import { useFeedbackStore } from "@ogw_front/stores/feedback";

// Local imports
import type { CloudProject } from "@vease/composables/cloud_projects";
import { useOpenProject } from "@vease/composables/open_project";

const OPEN_FAILED = "The project could not be opened";

interface UseOpenCloudFileReturn {
  // True once loaded. Rejects with the message to show, only when no other one tells the failure
  openCloudFile: (file: File, project: CloudProject) => Promise<boolean>;
  // For a failure no dialog can show
  showOpenFailure: (error: unknown) => void;
}

// Opens the downloaded file of a cloud project
function useOpenCloudFile(): UseOpenCloudFileReturn {
  const feedbackStore = useFeedbackStore();
  const { openProject } = useOpenProject();

  // A failed request to the microservices is already shown when the load rejects
  async function openCloudFile(file: File, project: CloudProject): Promise<boolean> {
    let isErrorShown = false;
    const stopListening = feedbackStore.$onAction(({ name }) => {
      isErrorShown ||= name === "add_error";
    });
    try {
      return await openProject(file, project);
    } catch {
      if (isErrorShown) {
        return false;
      }
      // Without the cause: it can hold the request, so the token of the microservices
      // oxlint-disable-next-line preserve-caught-error
      throw new Error(OPEN_FAILED);
    } finally {
      stopListening();
    }
  }

  function showOpenFailure(error: unknown): void {
    feedbackStore.add_error(0, "", "Open from cloud", errorMessage(error));
  }

  return { openCloudFile, showOpenFailure };
}

export { useOpenCloudFile };

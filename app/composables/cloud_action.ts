// Third party imports
import type { ComputedRef, Ref } from "vue";
import { errorMessage } from "@ogw_shared/utils/error_message";
import { useFeedbackStore } from "@ogw_front/stores/feedback";

// Local imports
import type { CloudDialogData } from "@vease/composables/cloud_dialog";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

interface CloudAction {
  // The name of the running action
  running: Ref<string | undefined>;
  // No action can start: one runs, or a save
  isLocked: ComputedRef<boolean>;
  run: <Result>(
    name: string,
    send: () => Promise<Result>,
    apply: (result: Result) => void,
  ) => Promise<boolean>;
}

/* The actions of a dialog on a cloud project, one at a time. A failure shows in the dialog. Once the
   account changed, the dialog is no longer the one of the action: its result is dropped, and its
   failure shows in the feedback, under the title */
function useCloudAction(
  title: string,
  { isOpen, failure }: Pick<CloudDialogData<unknown>, "isOpen" | "failure">,
): CloudAction {
  const cloudProjectStore = useCloudProjectStore();
  const feedbackStore = useFeedbackStore();
  const running = ref<string>();
  const isLocked = computed(() => running.value !== undefined || cloudProjectStore.saving);

  // An action only outlives the dialog when the account changed: the next one is not kept waiting
  watch(isOpen, () => {
    running.value = undefined;
  });

  // True once done and applied
  async function run<Result>(
    name: string,
    send: () => Promise<Result>,
    apply: (result: Result) => void,
  ): Promise<boolean> {
    if (isLocked.value) {
      return false;
    }
    const isSameAccount = cloudProjectStore.accountCheck();
    running.value = name;
    failure.value = undefined;
    try {
      const result = await send();
      if (isSameAccount()) {
        apply(result);
      }
      return isSameAccount();
    } catch (error) {
      if (isSameAccount()) {
        failure.value = error;
      } else {
        feedbackStore.add_error(0, "", title, errorMessage(error));
      }
      return false;
    } finally {
      if (isSameAccount()) {
        running.value = undefined;
      }
    }
  }

  return { running, isLocked, run };
}

export { useCloudAction };

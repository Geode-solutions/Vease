// Third party imports
import type { ComputedRef, Ref } from "vue";
import { errorMessage } from "@ogw_shared/utils/error_message";
import { useFeedbackStore } from "@ogw_front/stores/feedback";

// Local imports
import type { CloudDialogData } from "@vease/composables/cloud_dialog";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

// Neutral: another account can be signed in by then
const CHANGE_SAVED = "The change made before the account changed was saved";

interface CloudActionOptions {
  // Runs after a failure shown in the dialog, before the next action can start. It must not reject
  onFailure?: (error: unknown) => Promise<void>;
}

interface CloudAction {
  // The name of the running action
  running: Ref<string | undefined>;
  // No action can start: one runs, or a save
  isLocked: ComputedRef<boolean>;
  // The done message, if any, is shown whatever the account is by then
  run: <Result>(
    name: string,
    send: () => Promise<Result>,
    apply: (result: Result) => void,
    doneMessage?: string,
  ) => Promise<boolean>;
}

/* The actions of a dialog on a cloud project, one at a time. A failure shows in the dialog. Once the
   account changed, the dialog is no longer the one of the action: its result is not applied, and its
   outcome shows in the feedback, a failure being under the title */
function useCloudAction(
  title: string,
  { isOpen, failure }: Pick<CloudDialogData<unknown>, "isOpen" | "failure">,
  { onFailure }: CloudActionOptions = {},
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
    doneMessage?: string,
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
      const message = doneMessage ?? (isSameAccount() ? undefined : CHANGE_SAVED);
      if (message !== undefined) {
        feedbackStore.add_success(message);
      }
      return isSameAccount();
    } catch (error) {
      if (isSameAccount()) {
        failure.value = error;
        await onFailure?.(error);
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

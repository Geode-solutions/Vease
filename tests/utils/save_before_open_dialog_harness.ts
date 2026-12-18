// Third party imports
import { type VueWrapper, flushPromises } from "@vue/test-utils";

// Local imports
import SaveBeforeOpenDialog from "@vease/components/Layout/SaveBeforeOpenDialog.vue";
import { mountWithPlugins } from "@vease_tests/utils";

type DialogWrapper = VueWrapper<InstanceType<typeof SaveBeforeOpenDialog>>;

function mountSaveBeforeOpenDialog(): DialogWrapper {
  return mountWithPlugins(SaveBeforeOpenDialog, {
    props: { show: true },
    attachTo: document.body,
  });
}

// The dialog content is teleported out of the wrapper
async function clickDialogButton(wrapper: DialogWrapper, testId: string): Promise<void> {
  const button = document.body.querySelector(`[data-testid="${testId}"]`);
  if (button === null) {
    throw new Error(`No ${testId} button`);
  }
  button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await wrapper.vm.$nextTick();
}

async function pressEscape(wrapper: DialogWrapper): Promise<void> {
  await flushPromises();
  globalThis.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  await wrapper.vm.$nextTick();
}

export { clickDialogButton, mountSaveBeforeOpenDialog, pressEscape };

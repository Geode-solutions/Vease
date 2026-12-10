// Local imports
import UpdateSnackbar from "@vease/components/Updater/UpdateSnackbar.vue";
import { mountWithPlugins } from "@vease_tests/utils";

function mountSnackbar(): ReturnType<typeof mountWithPlugins> {
  return mountWithPlugins(UpdateSnackbar, { attachTo: document.body });
}

export { mountSnackbar };

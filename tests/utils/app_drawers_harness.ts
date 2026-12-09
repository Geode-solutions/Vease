// Local imports
import AppDrawers from "@vease/components/Layout/AppDrawers.vue";
import DrawerManager from "@vease/components/Layout/DrawerManager.vue";
import { mountWithPlugins } from "@vease_tests/utils";

// Drops the named files on the drawers. Requires the test file to vi.mock DrawerManager.vue
function dropFiles(names: string[]): void {
  const wrapper = mountWithPlugins(AppDrawers);
  const files = names.map((name) => new File(["content"], name));
  wrapper.findComponent(DrawerManager).vm.$emit("files-dropped", files);
}

export { dropFiles };

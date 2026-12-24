import { TOOLS } from "@vease/utils/create_tools";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

export default defineNuxtPlugin(() => {
  const userInterfaceStore = useUserInterfaceStore();
  for (const tool of TOOLS) {
    userInterfaceStore.registerToolComponent(tool);
  }
});

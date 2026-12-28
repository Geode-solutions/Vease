// Third party imports
import { setIsAppReady } from "@ogw_shared/scripts";
import { useAppStore } from "@ogw_front/stores/app";

// Local imports
import { appServerHeaders } from "@vease/utils/app_server_url";

// Tells the app server that the page is ready: the scripts driving the app wait for it
async function sendAppReady(): Promise<void> {
  await setIsAppReady(useAppStore().base_url, true, appServerHeaders());
}

export { sendAppReady };

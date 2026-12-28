// Local imports
import { appMode } from "@ogw_shared/app_mode";
import { microservicesAuthHeaders } from "@ogw_server/utils/microservices_token";

// The headers of the requests this server sends to its own routes: only a cloud app server requires the token
function appServerHeaders(): Record<string, string> {
  if (useRuntimeConfig().public.MODE !== appMode.CLOUD_SERVER) {
    return {};
  }
  return microservicesAuthHeaders();
}

export { appServerHeaders };

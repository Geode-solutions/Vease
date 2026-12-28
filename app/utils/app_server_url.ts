// Local imports
import type { Route } from "@ogw_front/types/server";
import type { Url } from "@ogw_front/types/files";
import { isCloudMode } from "@ogw_front/utils/stores";
import { useAppStore } from "@ogw_front/stores/app";
import { withInstanceToken } from "@ogw_internal/utils/instance_token";

// The app server is the page origin on desktop and browser, but the session's Cloud Run instance on cloud
function appServerUrl(route: Route): Url {
  return `${useAppStore().base_url}${route}`;
}

// The app server of a cloud instance requires the instance token; the local ones are open
function appServerHeaders(headers?: Record<string, string>): Record<string, string> {
  return withInstanceToken({ instance_token: isCloudMode() }, headers);
}

export { appServerHeaders, appServerUrl };

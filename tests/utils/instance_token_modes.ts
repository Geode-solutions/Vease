// Third party imports
import { appMode } from "@ogw_shared/app_mode";
import { useInfraStore } from "@ogw_front/stores/infra";

const INSTANCE_TOKEN = "instance-token";
const INSTANCE_HEADERS = { Authorization: `Bearer ${INSTANCE_TOKEN}` };

// What the app server is sent in each mode, once the page knows the instance token
const HEADERS_BY_MODE: { mode: string; headers: Record<string, string> }[] = [
  { mode: appMode.CLOUD, headers: INSTANCE_HEADERS },
  { mode: appMode.BROWSER, headers: {} },
  { mode: appMode.DESKTOP, headers: {} },
];

// The page runs in this mode and knows the token of its instance
function startInstance(mode: string, token = INSTANCE_TOKEN): void {
  const infraStore = useInfraStore();
  infraStore.app_mode = mode;
  infraStore.set_microservices_token(token);
}

export { HEADERS_BY_MODE, INSTANCE_HEADERS, startInstance };

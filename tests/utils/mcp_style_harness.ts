// Local imports
import type { RouteCall } from "@vease_server/mcp/utils/style_plan_common";

function routeCall(route: string, ids: string[], params: Record<string, unknown>): RouteCall {
  return { route: `/api/controller/style/${route}`, ids, params };
}

function styleUpdated(response: Record<string, unknown>): string {
  return `Style updated: ${JSON.stringify(response)}`;
}

export { routeCall, styleUpdated };

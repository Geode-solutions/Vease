// Local imports
import { controllerHandlers } from "@vease/utils/controller/index";

async function runControllerCommand(
  command: string,
  params: Record<string, unknown> = {},
): Promise<unknown> {
  const result = await controllerHandlers[command]?.(params);
  return result;
}

export { runControllerCommand };

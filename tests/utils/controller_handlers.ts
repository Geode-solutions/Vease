// Third party imports
import type { Mock } from "vitest";

// Local imports
import { controllerHandlers } from "@vease/utils/controller/index";

interface RequestArgs {
  schema: { $id: string };
  params?: Record<string, unknown>;
}

interface ViewerRequest {
  schema: { rpc?: string };
  params: { camera_options?: unknown };
}

type BackRequest = Mock<(args: RequestArgs) => Promise<unknown>>;
type MeshComponentGeodeIds = Mock<(id: string, type: string) => Promise<string[]>>;

async function runCommand(command: string, params: Record<string, unknown>): Promise<unknown> {
  const handler = controllerHandlers[command];
  if (handler === undefined) {
    throw new Error(`No controller command ${command}`);
  }
  const result = await handler(params);
  return result;
}

// The back answers each attribute names request with the attributes of its schema
function answerAttributes(
  request: BackRequest,
  attributesBySchemaId: Record<string, unknown[]>,
): void {
  request.mockImplementation(async ({ schema }) => {
    await Promise.resolve();
    return { attributes: attributesBySchemaId[schema.$id] ?? [] };
  });
}

// The data store answers the component geode ids of each type
function answerComponents(
  getMeshComponentGeodeIds: MeshComponentGeodeIds,
  geodeIdsByType: Record<string, string[]>,
): void {
  getMeshComponentGeodeIds.mockImplementation(async (_id, type) => {
    await Promise.resolve();
    return geodeIdsByType[type] ?? [];
  });
}

function requestedSchemaIds(request: BackRequest): string[] {
  return request.mock.calls.map(([{ schema }]) => schema.$id);
}

// The camera options sent to the remote viewer by every update_camera request
function sentCameras(request: Mock<(args: ViewerRequest) => Promise<unknown>>): unknown[] {
  return request.mock.calls
    .filter(([{ schema }]) => schema.rpc === "update_camera")
    .map(([{ params }]) => params.camera_options);
}

export { answerAttributes, answerComponents, requestedSchemaIds, runCommand, sentCameras };
export type { RequestArgs, ViewerRequest };

// Third party imports
import type { Mock } from "vitest";

interface RequestArgs {
  schema: { $id: string };
  params?: Record<string, unknown>;
}

type RequestMock = Mock<(args: RequestArgs) => Promise<unknown>>;
type RequestAnswer = (args: RequestArgs) => Promise<unknown>;

interface AttributeFixture {
  attribute_name: string;
  nb_items: number;
  min_value: number;
  max_value: number;
}

function answerAttributes(
  request: RequestMock,
  attributesBySchemaId: Record<string, unknown[]>,
): void {
  request.mockImplementation(async ({ schema }) => {
    await Promise.resolve();
    return { attributes: attributesBySchemaId[schema.$id] ?? [] };
  });
}

function requestedSchemaIds(request: RequestMock): string[] {
  return request.mock.calls.map(([{ schema }]) => schema.$id);
}

function answerComponents(
  getMeshComponentGeodeIds: Mock<(id: string, type: string) => Promise<string[]>>,
  geodeIdsByType: Record<string, string[]>,
): void {
  getMeshComponentGeodeIds.mockImplementation(async (_id, type) => {
    await Promise.resolve();
    return geodeIdsByType[type] ?? [];
  });
}

// Back answers for thresholds over several data, keyed by data id
function depthUpToPerData(
  depth: AttributeFixture,
  depthUpTo: Record<string, number>,
): RequestAnswer {
  return async ({ params }) => {
    await Promise.resolve();
    return { attributes: [{ ...depth, max_value: depthUpTo[String(params?.id)] }] };
  };
}

function depthOnMeshOnly(depth: AttributeFixture, meshId: string): RequestAnswer {
  return async ({ params }) => {
    await Promise.resolve();
    return { attributes: [depth].filter(() => params?.id === meshId) };
  };
}

// Back answers keyed by data id then by attribute schema
function depthOnPolygonsOfMeshAndVerticesOfOther(
  depth: AttributeFixture,
  depthOn: Record<string, string>,
): RequestAnswer {
  return async ({ schema, params }) => {
    await Promise.resolve();
    return { attributes: [depth].filter(() => depthOn[String(params?.id)] === schema.$id) };
  };
}

export {
  answerAttributes,
  answerComponents,
  depthOnMeshOnly,
  depthOnPolygonsOfMeshAndVerticesOfOther,
  depthUpToPerData,
  requestedSchemaIds,
};
export type { RequestArgs, RequestMock };

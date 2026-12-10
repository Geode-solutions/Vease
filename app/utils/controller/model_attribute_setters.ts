// Local imports
import type { AttributeColorMap, AttributeTimeStep } from "@ogw_front/types/attribute";
import type { AttributeKind, ModelComponentTarget } from "@vease/utils/controller/targets";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import type { NonEmptyArray } from "@ogw_front/utils/arrays";
import type { StyleStore } from "@vease/utils/controller/attribute_setter_types";
import type { ValidAttributeInput } from "@ogw_internal/stores/data_style/remote/attribute_types";

interface ModelAttributeSetters {
  colorMap: (
    store: StyleStore,
    modelId: DataId,
    componentId?: ModelComponentId,
  ) => AttributeColorMap | undefined;
  storedTimeStep: (
    store: StyleStore,
    modelId: DataId,
    componentId?: ModelComponentId,
  ) => AttributeTimeStep | undefined;
  attribute: (
    store: StyleStore,
    modelId: DataId,
    componentIds: NonEmptyArray<ModelComponentId>,
    input: ValidAttributeInput,
  ) => Promise<unknown>;
  timeStep: (
    store: StyleStore,
    modelId: DataId,
    componentIds: NonEmptyArray<ModelComponentId>,
    timeStep: AttributeTimeStep,
  ) => Promise<unknown>;
}

interface ModelComponentSetters {
  kinds: Partial<Record<AttributeKind, ModelAttributeSetters>>;
  activate: (
    store: StyleStore,
    modelId: DataId,
    componentIds: NonEmptyArray<ModelComponentId>,
    kind: AttributeKind,
  ) => Promise<unknown>;
}

/* oxlint-disable typescript/promise-function-async -- thin forwards to the store setters, which are already async */
const MODEL_SETTERS: Record<ModelComponentTarget, ModelComponentSetters> = {
  corners: {
    kinds: {
      vertex: {
        colorMap: (store, modelId, componentId) =>
          store.modelCornersRemoteVertexAttributeColorMap(modelId, componentId),
        storedTimeStep: (store, modelId, componentId) =>
          store.modelCornersRemoteVertexAttributeTimeStep(modelId, componentId),
        attribute: (store, modelId, ids, input) =>
          store.setModelCornersRemoteVertexAttribute(modelId, ids, input),
        timeStep: (store, modelId, ids, step) =>
          store.setModelCornersRemoteVertexAttributeTimeStep(modelId, ids, step),
      },
    },
    activate: (store, modelId, ids, kind) =>
      store.setModelCornersRemoteActiveColoring(modelId, ids, kind),
  },
  lines: {
    kinds: {
      edge: {
        colorMap: (store, modelId, componentId) =>
          store.modelLinesRemoteEdgeAttributeColorMap(modelId, componentId),
        storedTimeStep: (store, modelId, componentId) =>
          store.modelLinesRemoteEdgeAttributeTimeStep(modelId, componentId),
        attribute: (store, modelId, ids, input) =>
          store.setModelLinesRemoteEdgeAttribute(modelId, ids, input),
        timeStep: (store, modelId, ids, step) =>
          store.setModelLinesRemoteEdgeAttributeTimeStep(modelId, ids, step),
      },
      vertex: {
        colorMap: (store, modelId, componentId) =>
          store.modelLinesRemoteVertexAttributeColorMap(modelId, componentId),
        storedTimeStep: (store, modelId, componentId) =>
          store.modelLinesRemoteVertexAttributeTimeStep(modelId, componentId),
        attribute: (store, modelId, ids, input) =>
          store.setModelLinesRemoteVertexAttribute(modelId, ids, input),
        timeStep: (store, modelId, ids, step) =>
          store.setModelLinesRemoteVertexAttributeTimeStep(modelId, ids, step),
      },
    },
    activate: (store, modelId, ids, kind) =>
      store.setModelLinesRemoteActiveColoring(modelId, ids, kind),
  },
  surfaces: {
    kinds: {
      polygon: {
        colorMap: (store, modelId, componentId) =>
          store.modelSurfacesRemotePolygonAttributeColorMap(modelId, componentId),
        storedTimeStep: (store, modelId, componentId) =>
          store.modelSurfacesRemotePolygonAttributeTimeStep(modelId, componentId),
        attribute: (store, modelId, ids, input) =>
          store.setModelSurfacesRemotePolygonAttribute(modelId, ids, input),
        timeStep: (store, modelId, ids, step) =>
          store.setModelSurfacesRemotePolygonAttributeTimeStep(modelId, ids, step),
      },
      vertex: {
        colorMap: (store, modelId, componentId) =>
          store.modelSurfacesRemoteVertexAttributeColorMap(modelId, componentId),
        storedTimeStep: (store, modelId, componentId) =>
          store.modelSurfacesRemoteVertexAttributeTimeStep(modelId, componentId),
        attribute: (store, modelId, ids, input) =>
          store.setModelSurfacesRemoteVertexAttribute(modelId, ids, input),
        timeStep: (store, modelId, ids, step) =>
          store.setModelSurfacesRemoteVertexAttributeTimeStep(modelId, ids, step),
      },
    },
    activate: (store, modelId, ids, kind) =>
      store.setModelSurfacesRemoteActiveColoring(modelId, ids, kind),
  },
  blocks: {
    kinds: {
      polyhedron: {
        colorMap: (store, modelId, componentId) =>
          store.modelBlocksRemotePolyhedronAttributeColorMap(modelId, componentId),
        storedTimeStep: (store, modelId, componentId) =>
          store.modelBlocksRemotePolyhedronAttributeTimeStep(modelId, componentId),
        attribute: (store, modelId, ids, input) =>
          store.setModelBlocksRemotePolyhedronAttribute(modelId, ids, input),
        timeStep: (store, modelId, ids, step) =>
          store.setModelBlocksRemotePolyhedronAttributeTimeStep(modelId, ids, step),
      },
      vertex: {
        colorMap: (store, modelId, componentId) =>
          store.modelBlocksRemoteVertexAttributeColorMap(modelId, componentId),
        storedTimeStep: (store, modelId, componentId) =>
          store.modelBlocksRemoteVertexAttributeTimeStep(modelId, componentId),
        attribute: (store, modelId, ids, input) =>
          store.setModelBlocksRemoteVertexAttribute(modelId, ids, input),
        timeStep: (store, modelId, ids, step) =>
          store.setModelBlocksRemoteVertexAttributeTimeStep(modelId, ids, step),
      },
    },
    activate: (store, modelId, ids, kind) =>
      store.setModelBlocksRemoteActiveColoring(modelId, ids, kind),
  },
};
/* oxlint-enable typescript/promise-function-async */

export { MODEL_SETTERS };

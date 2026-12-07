// Local imports
import type { AttributeColorMap, AttributeTimeStep } from "@ogw_front/types/attribute";
import {
  type AttributeKind,
  type MeshElement,
  isModelComponentTarget,
} from "@vease/utils/controller/targets";
import { ControllerError } from "@vease/utils/controller/errors";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { FoundAttribute } from "@vease/utils/controller/attributes";
import { MODEL_SETTERS } from "@vease/utils/controller/model_attribute_setters";
import type { StyleStore } from "@vease/utils/controller/attribute_setter_types";
import type { ValidAttributeInput } from "@ogw_internal/stores/data_style/remote/attribute_types";
import { isNonEmpty } from "@ogw_front/utils/arrays";

interface MeshAttributeSetters {
  colorMap: (store: StyleStore, meshId: DataId) => AttributeColorMap | undefined;
  storedTimeStep: (store: StyleStore, meshId: DataId) => AttributeTimeStep | undefined;
  attribute: (store: StyleStore, meshId: DataId, input: ValidAttributeInput) => Promise<unknown>;
  timeStep: (store: StyleStore, meshId: DataId, timeStep: AttributeTimeStep) => Promise<unknown>;
}

interface MeshElementSetters {
  kinds: Partial<Record<AttributeKind, MeshAttributeSetters>>;
  activate: (store: StyleStore, meshId: DataId, kind: AttributeKind) => Promise<unknown>;
}

interface AttributeBinding {
  currentColorMap: () => AttributeColorMap | undefined;
  storedTimeStep: () => AttributeTimeStep | undefined;
  apply: (input: ValidAttributeInput) => Promise<unknown>;
  applyTimeStep: (timeStep: AttributeTimeStep) => Promise<unknown>;
  activate: () => Promise<unknown>;
}

/* oxlint-disable typescript/promise-function-async -- thin forwards to the store setters, which are already async */
const MESH_SETTERS: Record<MeshElement, MeshElementSetters> = {
  points: {
    kinds: {
      vertex: {
        colorMap: (store, meshId) => store.meshPointsRemoteVertexAttributeColorMap(meshId),
        storedTimeStep: (store, meshId) => store.meshPointsRemoteVertexAttributeTimeStep(meshId),
        attribute: (store, meshId, input) =>
          store.setMeshPointsRemoteVertexAttribute(meshId, input),
        timeStep: (store, meshId, step) =>
          store.setMeshPointsRemoteVertexAttributeTimeStep(meshId, step),
      },
    },
    activate: (store, meshId, kind) => store.setMeshPointsRemoteActiveColoring(meshId, kind),
  },
  edges: {
    kinds: {
      edge: {
        colorMap: (store, meshId) => store.meshEdgesRemoteEdgeAttributeColorMap(meshId),
        storedTimeStep: (store, meshId) => store.meshEdgesRemoteEdgeAttributeTimeStep(meshId),
        attribute: (store, meshId, input) => store.setMeshEdgesRemoteEdgeAttribute(meshId, input),
        timeStep: (store, meshId, step) =>
          store.setMeshEdgesRemoteEdgeAttributeTimeStep(meshId, step),
      },
      vertex: {
        colorMap: (store, meshId) => store.meshEdgesRemoteVertexAttributeColorMap(meshId),
        storedTimeStep: (store, meshId) => store.meshEdgesRemoteVertexAttributeTimeStep(meshId),
        attribute: (store, meshId, input) => store.setMeshEdgesRemoteVertexAttribute(meshId, input),
        timeStep: (store, meshId, step) =>
          store.setMeshEdgesRemoteVertexAttributeTimeStep(meshId, step),
      },
    },
    activate: (store, meshId, kind) => store.setMeshEdgesRemoteActiveColoring(meshId, kind),
  },
  cells: {
    kinds: {
      cell: {
        colorMap: (store, meshId) => store.meshCellsRemoteCellAttributeColorMap(meshId),
        storedTimeStep: (store, meshId) => store.meshCellsRemoteCellAttributeTimeStep(meshId),
        attribute: (store, meshId, input) => store.setMeshCellsRemoteCellAttribute(meshId, input),
        timeStep: (store, meshId, step) =>
          store.setMeshCellsRemoteCellAttributeTimeStep(meshId, step),
      },
      vertex: {
        colorMap: (store, meshId) => store.meshCellsRemoteVertexAttributeColorMap(meshId),
        storedTimeStep: (store, meshId) => store.meshCellsRemoteVertexAttributeTimeStep(meshId),
        attribute: (store, meshId, input) => store.setMeshCellsRemoteVertexAttribute(meshId, input),
        timeStep: (store, meshId, step) =>
          store.setMeshCellsRemoteVertexAttributeTimeStep(meshId, step),
      },
    },
    activate: (store, meshId, kind) => store.setMeshCellsRemoteActiveColoring(meshId, kind),
  },
  polygons: {
    kinds: {
      polygon: {
        colorMap: (store, meshId) => store.meshPolygonsRemotePolygonAttributeColorMap(meshId),
        storedTimeStep: (store, meshId) => store.meshPolygonsRemotePolygonAttributeTimeStep(meshId),
        attribute: (store, meshId, input) =>
          store.setMeshPolygonsRemotePolygonAttribute(meshId, input),
        timeStep: (store, meshId, step) =>
          store.setMeshPolygonsRemotePolygonAttributeTimeStep(meshId, step),
      },
      vertex: {
        colorMap: (store, meshId) => store.meshPolygonsRemoteVertexAttributeColorMap(meshId),
        storedTimeStep: (store, meshId) => store.meshPolygonsRemoteVertexAttributeTimeStep(meshId),
        attribute: (store, meshId, input) =>
          store.setMeshPolygonsRemoteVertexAttribute(meshId, input),
        timeStep: (store, meshId, step) =>
          store.setMeshPolygonsRemoteVertexAttributeTimeStep(meshId, step),
      },
    },
    activate: (store, meshId, kind) => store.setMeshPolygonsRemoteActiveColoring(meshId, kind),
  },
  polyhedra: {
    kinds: {
      polyhedron: {
        colorMap: (store, meshId) => store.meshPolyhedraRemotePolyhedronAttributeColorMap(meshId),
        storedTimeStep: (store, meshId) =>
          store.meshPolyhedraRemotePolyhedronAttributeTimeStep(meshId),
        attribute: (store, meshId, input) =>
          store.setMeshPolyhedraRemotePolyhedronAttribute(meshId, input),
        timeStep: (store, meshId, step) =>
          store.setMeshPolyhedraRemotePolyhedronAttributeTimeStep(meshId, step),
      },
      vertex: {
        colorMap: (store, meshId) => store.meshPolyhedraRemoteVertexAttributeColorMap(meshId),
        storedTimeStep: (store, meshId) => store.meshPolyhedraRemoteVertexAttributeTimeStep(meshId),
        attribute: (store, meshId, input) =>
          store.setMeshPolyhedraRemoteVertexAttribute(meshId, input),
        timeStep: (store, meshId, step) =>
          store.setMeshPolyhedraRemoteVertexAttributeTimeStep(meshId, step),
      },
    },
    activate: (store, meshId, kind) => store.setMeshPolyhedraRemoteActiveColoring(meshId, kind),
  },
};

function bindAttribute(
  store: StyleStore,
  dataId: DataId,
  { target, kind, componentIds = [] }: FoundAttribute,
): AttributeBinding {
  if (isModelComponentTarget(target)) {
    if (!isNonEmpty(componentIds)) {
      throw new ControllerError(`Model ${target} has no component to color`);
    }
    const { kinds, activate } = MODEL_SETTERS[target];
    const setters = kinds[kind];
    if (setters === undefined) {
      throw new ControllerError(`Model ${target} cannot be colored by ${kind} attributes`);
    }
    return {
      currentColorMap: () => setters.colorMap(store, dataId, componentIds[0]),
      storedTimeStep: () => setters.storedTimeStep(store, dataId, componentIds[0]),
      apply: (input) => setters.attribute(store, dataId, componentIds, input),
      applyTimeStep: (step) => setters.timeStep(store, dataId, componentIds, step),
      activate: () => activate(store, dataId, componentIds, kind),
    };
  }
  const { kinds, activate } = MESH_SETTERS[target];
  const setters = kinds[kind];
  if (setters === undefined) {
    throw new ControllerError(`Mesh ${target} cannot be colored by ${kind} attributes`);
  }
  return {
    currentColorMap: () => setters.colorMap(store, dataId),
    storedTimeStep: () => setters.storedTimeStep(store, dataId),
    apply: (input) => setters.attribute(store, dataId, input),
    applyTimeStep: (step) => setters.timeStep(store, dataId, step),
    activate: () => activate(store, dataId, kind),
  };
}
/* oxlint-enable typescript/promise-function-async */

export { bindAttribute };
export type { AttributeBinding };

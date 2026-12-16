// Third party imports
import type { ColorRGBA, EdgeWidth, PointSize } from "@geode/opengeodeweb-viewer/schema_types";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";

// Local imports
import {
  type StyleStore,
  checkMesh,
  styleCommand,
} from "@vease/utils/controller/handlers/style/common";
import type { ControllerHandler } from "@vease/utils/controller/index";
import type { CssColor } from "@ogw_front/types/ui";
import type { MeshElement } from "@vease/utils/controller/targets";
import { hexToRgba } from "@vease/utils/controller/color";
import { setDataVisibility } from "@vease/utils/data_actions";

type Setter<Value> = (store: StyleStore, meshId: DataId, value: Value) => Promise<unknown>;

interface MeshElementSetters {
  visibility: Setter<boolean>;
  color: Setter<ColorRGBA>;
  constantColoring: (store: StyleStore, meshId: DataId) => Promise<unknown>;
}

/* oxlint-disable typescript/promise-function-async -- thin forwards to the store setters, which are already async */
const MESH_ELEMENT_SETTERS: Record<MeshElement, MeshElementSetters> = {
  points: {
    visibility: (store, meshId, value) => store.setMeshPointsRemoteVisibility(meshId, value),
    color: (store, meshId, value) => store.setMeshPointsRemoteColor(meshId, value),
    constantColoring: (store, meshId) =>
      store.setMeshPointsRemoteActiveColoring(meshId, "constant"),
  },
  edges: {
    visibility: (store, meshId, value) => store.setMeshEdgesRemoteVisibility(meshId, value),
    color: (store, meshId, value) => store.setMeshEdgesRemoteColor(meshId, value),
    constantColoring: (store, meshId) => store.setMeshEdgesRemoteActiveColoring(meshId, "constant"),
  },
  cells: {
    visibility: (store, meshId, value) => store.setMeshCellsRemoteVisibility(meshId, value),
    color: (store, meshId, value) => store.setMeshCellsRemoteColor(meshId, value),
    constantColoring: (store, meshId) => store.setMeshCellsRemoteActiveColoring(meshId, "constant"),
  },
  polygons: {
    visibility: (store, meshId, value) => store.setMeshPolygonsRemoteVisibility(meshId, value),
    color: (store, meshId, value) => store.setMeshPolygonsRemoteColor(meshId, value),
    constantColoring: (store, meshId) =>
      store.setMeshPolygonsRemoteActiveColoring(meshId, "constant"),
  },
  polyhedra: {
    visibility: (store, meshId, value) => store.setMeshPolyhedraRemoteVisibility(meshId, value),
    color: (store, meshId, value) => store.setMeshPolyhedraRemoteColor(meshId, value),
    constantColoring: (store, meshId) =>
      store.setMeshPolyhedraRemoteActiveColoring(meshId, "constant"),
  },
};
/* oxlint-enable typescript/promise-function-async */

const MESH_ELEMENTS: MeshElement[] = ["points", "edges", "cells", "polygons", "polyhedra"];

function elementCommands(element: MeshElement): Record<string, ControllerHandler> {
  const setters = MESH_ELEMENT_SETTERS[element];
  return {
    [`style/mesh/${element}/visibility`]: styleCommand(
      async (store, item, { visibility }: { visibility: boolean }, viewerId) => {
        checkMesh(viewerId, item, element);
        await setters.visibility(store, item.data_id, visibility);
      },
    ),
    // A color shows only under the constant coloring, so it switches the element to it
    [`style/mesh/${element}/color`]: styleCommand(
      async (store, item, { color }: { color: CssColor }, viewerId) => {
        checkMesh(viewerId, item, element);
        await setters.color(store, item.data_id, hexToRgba(color));
        await setters.constantColoring(store, item.data_id);
      },
    ),
  };
}

const MESH_STYLE_COMMANDS: Record<string, ControllerHandler> = {
  // The whole mesh visibility also shows or hides it in the data tree of the viewer
  "style/mesh/visibility": styleCommand(
    async (_store, item, { visibility }: { visibility: boolean }, viewerId) => {
      checkMesh(viewerId, item);
      await setDataVisibility(item.data_id, visibility, [viewerId]);
    },
  ),
  "style/mesh/color": styleCommand(
    async (store, item, { color }: { color: CssColor }, viewerId) => {
      checkMesh(viewerId, item);
      await store.setMeshRemoteColor(item.data_id, hexToRgba(color));
    },
  ),
  ...Object.fromEntries(
    MESH_ELEMENTS.flatMap((element) => Object.entries(elementCommands(element))),
  ),
  "style/mesh/points/size": styleCommand(
    async (store, item, { size }: { size: PointSize }, viewerId) => {
      checkMesh(viewerId, item, "points");
      await store.setMeshPointsRemoteSize(item.data_id, size);
    },
  ),
  "style/mesh/edges/width": styleCommand(
    async (store, item, { width }: { width: EdgeWidth }, viewerId) => {
      checkMesh(viewerId, item, "edges");
      await store.setMeshEdgesRemoteWidth(item.data_id, width);
    },
  ),
  "style/mesh/cells/coloring": styleCommand(
    async (store, item, { coloring }: { coloring: "constant" | "textures" }, viewerId) => {
      checkMesh(viewerId, item, "cells");
      await store.setMeshCellsRemoteActiveColoring(item.data_id, coloring);
    },
  ),
  "style/mesh/polygons/coloring": styleCommand(
    async (store, item, { coloring }: { coloring: "constant" | "textures" }, viewerId) => {
      checkMesh(viewerId, item, "polygons");
      await store.setMeshPolygonsRemoteActiveColoring(item.data_id, coloring);
    },
  ),
};

export { MESH_STYLE_COMMANDS };

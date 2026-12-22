// What the data-details browser command answers, for the response check of GET /api/controller/data/details

// Local imports
import { fakeDataId, fakeGeodeId } from "@vease_tests/utils/route_response";

const MESH_ID = fakeDataId("mesh-1");
const MODEL_ID = fakeDataId("model-1");
const IMAGE_ID = fakeDataId("image-1");
const TEXTURE_ID = fakeDataId("texture-1");

const SURFACE_GEODE_ID = fakeGeodeId("surface-1");
const CORNER_GEODE_ID = fakeGeodeId("corner-1");
const COLLECTION_GEODE_ID = fakeGeodeId("collection-1");

const DARK = { red: 20, green: 20, blue: 20, alpha: 1 };
const WHITE = { red: 255, green: 255, blue: 255, alpha: 1 };
const GREY = { red: 128, green: 128, blue: 128, alpha: 1 };

function emptyAttributeColoring(): { storedConfigs: Record<string, never> } {
  return { storedConfigs: {} };
}

// A surface mesh colored by a vertex attribute, a range and a colormap kept for it
const MESH_DETAILS = {
  id: MESH_ID,
  name: "surface",
  geode_object_type: "PolygonalSurface3D",
  viewer_object_type: "mesh",
  targets: ["points", "edges", "polygons"],
  attributes: [
    {
      target: "polygons",
      location: "vertex",
      name: "elevation",
      nb_items: 1,
      min: -12.5,
      max: 40,
      time_steps: [0, 1],
    },
  ],
  style: {
    data_id: MESH_ID,
    viewer_id: "viewer_1",
    visibility: true,
    points: {
      visibility: false,
      size: 10,
      coloring: { active: "constant", constant: DARK, vertex: emptyAttributeColoring() },
    },
    edges: {
      visibility: true,
      width: 1,
      coloring: {
        active: "constant",
        constant: { ...DARK, alpha: 0.25 },
        edge: emptyAttributeColoring(),
        vertex: emptyAttributeColoring(),
      },
    },
    polygons: {
      visibility: true,
      coloring: {
        active: "vertex",
        constant: WHITE,
        textures: [{ texture_name: "photo", id: TEXTURE_ID }],
        polygon: emptyAttributeColoring(),
        vertex: {
          name: "elevation",
          item: 0,
          storedConfigs: {
            elevation: {
              lastItem: 0,
              0: { minimum: -12.5, maximum: 40, colorMap: "Rainbow Uniform", no_data_color: GREY },
            },
          },
        },
      },
    },
    timeSteps: { "opengeodeweb_back/vertex_attribute_names": { elevation: 1 } },
  },
};

// A model with one surface, its own style set, and one collection holding it
const MODEL_DETAILS = {
  id: MODEL_ID,
  name: "model",
  geode_object_type: "BRep",
  viewer_object_type: "model",
  targets: ["points", "edges", "corners", "surfaces"],
  components: [
    { geode_id: CORNER_GEODE_ID, name: "Corner 1", type: "Corner", style: {} },
    {
      geode_id: SURFACE_GEODE_ID,
      name: "Top",
      type: "Surface",
      style: { visibility: false, coloring: "constant", color: "#d74242" },
    },
    {
      geode_id: COLLECTION_GEODE_ID,
      name: "Boundary",
      type: "ModelBoundary",
      items: [SURFACE_GEODE_ID],
    },
  ],
  attributes: [],
  style: {
    data_id: MODEL_ID,
    visibility: true,
    coloring: { active: "constant", constant: WHITE },
    points: { visibility: false, size: 10 },
    edges: { visibility: false, width: 1 },
    corners: {
      visibility: true,
      coloring: { active: "constant", constant: DARK, vertex: emptyAttributeColoring() },
    },
    surfaces: {
      visibility: true,
      coloring: {
        active: "constant",
        constant: WHITE,
        polygon: emptyAttributeColoring(),
        vertex: emptyAttributeColoring(),
      },
    },
  },
};

const IMAGE_DETAILS = {
  id: IMAGE_ID,
  name: "image",
  geode_object_type: "RasterImage2D",
  viewer_object_type: "image",
  dimension: 2,
  targets: [],
  attributes: [],
  style: { data_id: IMAGE_ID, visibility: true, opacity: 1 },
};

export { IMAGE_DETAILS, MESH_DETAILS, MESH_ID, MODEL_DETAILS };

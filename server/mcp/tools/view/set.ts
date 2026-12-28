// Third party imports
import { defineMcpTool } from "@nuxtjs/mcp-toolkit/server";
import { z } from "zod";

// Local imports
import {
  componentIds,
  dataId,
  hexColor,
  point3,
  viewerId,
} from "@vease_server/mcp/utils/controller_schemas";
import { callControllerAction } from "@vease_server/mcp/utils/controller_api";
import { controllerResponse } from "@vease_server/mcp/utils/controller_response";

// The view angle is in degrees: 180 would see everything flattened
const FLAT_VIEW_ANGLE = 180;

const ACCEPTED = {
  reset: ["viewerId"],
  focus: ["viewerId", "id", "componentIds"],
  orient: ["viewerId", "orientation"],
  look_at: ["viewerId", "direction", "center", "viewUp", "id", "componentIds", "viewAngle"],
  save: ["viewerId", "name"],
  restore: ["viewerId", "positionId"],
  camera: [
    "viewerId",
    "position",
    "focalPoint",
    "viewUp",
    "viewAngle",
    "azimuth",
    "elevation",
    "roll",
    "zoom",
  ],
  scene: ["viewerId", "zScaling", "backgroundColor", "axes", "grid"],
} as const;

export default defineMcpTool({
  name: "set-view",
  description:
    "The required way to move the camera or change the scene of the Vease viewer. Read " +
    "vease://viewer (or vease://viewer/{viewerId}) for the current camera, the saved camera positions and the z scaling, and " +
    "vease://data for the data IDs. Every action returns once the view is final, ready for an " +
    "export screenshot. Actions: reset (fit everything), focus (needs id; componentIds, model " +
    "component geode ids, narrows the focus), orient (needs orientation: xplus, xminus, yplus, " +
    "yminus, zplus or zminus), look_at (see below), camera (see below), save (needs name; " +
    "saves the current camera and returns the saved positions), restore (needs positionId of a " +
    "saved position) and scene (at least one of zScaling, backgroundColor, axes, grid).\n" +
    "look_at looks at a point from a direction. center (the point), direction and viewUp are " +
    "data coordinates [x, y, z], as data details report them, whatever the z scaling. " +
    "direction (needs it) is taken as a surface normal: the camera looks face-on at the plane " +
    "it is normal to, from the side it points to. With z scaling, the camera is not exactly on " +
    "the data-space ray center + t*direction. Give center, or id to fit that data " +
    "(componentIds, model component geode ids, fits those components), or both; with id " +
    "alone, the point is the center of the data. viewAngle in degrees. It returns the " +
    "resulting camera in scene coordinates (z multiplied by the z scaling), like vease://viewer " +
    "and the camera action.\n" +
    "camera sets position, focalPoint, viewUp (world [x, y, z]) and viewAngle (degrees), then " +
    "applies the relative moves, in degrees around the focal point: azimuth (turn around the " +
    "view up axis), elevation (raise the camera, >0 looks down more, or lower it), roll (rotate the image), and zoom (factor: 2 " +
    "twice closer, 0.5 twice farther). It returns the resulting camera. For an oblique 3D view " +
    "of geological data, start from reset or focus, then e.g. azimuth 30 and elevation 30.\n" +
    "Vease shows up to 4 viewers (vease://viewers) with the same data: the camera, z scaling " +
    "and scene are per viewer, except that linked viewers share the camera. Without viewerId " +
    "the command acts on the first viewer.",
  inputSchema: {
    viewerId: viewerId
      .optional()
      .describe("Viewer to act on (vease://viewers); the first viewer when absent"),
    action: z
      .enum(["reset", "focus", "orient", "look_at", "camera", "save", "restore", "scene"])
      .describe("What to do with the view"),
    id: dataId.optional().describe("Data to focus on; for focus and look_at"),
    componentIds: componentIds
      .optional()
      .describe("Model component geode ids to focus on; for focus and look_at on a model"),
    orientation: z
      .enum(["xplus", "xminus", "yplus", "yminus", "zplus", "zminus"])
      .optional()
      .describe("Axis the camera looks along; for orient"),
    name: z.string().min(1).optional().describe("Name of the camera position; for save"),
    positionId: z.number().int().optional().describe("ID of a saved camera position; for restore"),
    center: point3.optional().describe("Point to look at, data coordinates [x, y, z]; for look_at"),
    direction: point3
      .optional()
      .describe("Surface normal on the camera side, data coordinates [x, y, z]; for look_at"),
    position: point3.optional().describe("Camera position [x, y, z]; for camera"),
    focalPoint: point3.optional().describe("Point the camera looks at [x, y, z]; for camera"),
    viewUp: point3
      .optional()
      .describe("Direction shown as up [x, y, z]; for camera, and look_at in data coordinates"),
    viewAngle: z
      .number()
      .gt(0)
      .lt(FLAT_VIEW_ANGLE)
      .optional()
      .describe("Vertical view angle in degrees, default 30; for camera and look_at"),
    azimuth: z.number().optional().describe("Degrees to turn around the view up axis; for camera"),
    elevation: z
      .number()
      .optional()
      .describe("Degrees to raise the camera (>0, looking down more) or lower it; for camera"),
    roll: z.number().optional().describe("Degrees to rotate the image; for camera"),
    zoom: z
      .number()
      .positive()
      .optional()
      .describe("Zoom factor: >1 closer, <1 farther; for camera"),
    zScaling: z.number().positive().optional().describe("Vertical exaggeration; for scene"),
    backgroundColor: hexColor
      .optional()
      .describe(
        "Hex background color, #rrggbb. The scene text adapts to stay readable, unless its color was chosen; for scene",
      ),
    axes: z.boolean().optional().describe("Show (true) or hide (false) the axes; for scene"),
    grid: z.boolean().optional().describe("Show (true) or hide (false) the grid scale; for scene"),
  },
  handler: async ({ action, ...params }) => {
    const result = await callControllerAction(`/api/controller/view/${action}`, params, {
      accepted: ACCEPTED[action],
      context: `to ${action}`,
      errorPrefix: "Error setting view",
    });
    if (!result.ok) {
      return result.message;
    }
    return `View updated (${action}): ${JSON.stringify(controllerResponse(result.payload))}`;
  },
});

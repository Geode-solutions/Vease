// Local imports
import type dataManageTool from "@vease_server/mcp/tools/data/manage";
import type filterApplyTool from "@vease_server/mcp/tools/filter/apply";
import type styleSetTool from "@vease_server/mcp/tools/style/set";
import type viewSetTool from "@vease_server/mcp/tools/view/set";

// The full input of each MCP tool, its optional fields left undefined unless given

type DataManageInput = Parameters<typeof dataManageTool.handler>[0];
type FilterApplyInput = Parameters<typeof filterApplyTool.handler>[0];
type StyleSetInput = Parameters<typeof styleSetTool.handler>[0];
type ViewSetInput = Parameters<typeof viewSetTool.handler>[0];

function styleSetToolInput(
  input: Pick<StyleSetInput, "ids"> & Partial<StyleSetInput>,
): StyleSetInput {
  return {
    viewerId: undefined,
    target: undefined,
    componentIds: undefined,
    visibility: undefined,
    opacity: undefined,
    color: undefined,
    size: undefined,
    width: undefined,
    coloring: undefined,
    attribute: undefined,
    location: undefined,
    item: undefined,
    colormap: undefined,
    minimum: undefined,
    maximum: undefined,
    timeStep: undefined,
    noDataColor: undefined,
    ...input,
  };
}

function viewSetToolInput(
  input: Pick<ViewSetInput, "action"> & Partial<ViewSetInput>,
): ViewSetInput {
  return {
    viewerId: undefined,
    id: undefined,
    componentIds: undefined,
    orientation: undefined,
    name: undefined,
    positionId: undefined,
    position: undefined,
    focalPoint: undefined,
    viewUp: undefined,
    viewAngle: undefined,
    center: undefined,
    direction: undefined,
    azimuth: undefined,
    elevation: undefined,
    roll: undefined,
    zoom: undefined,
    zScaling: undefined,
    backgroundColor: undefined,
    axes: undefined,
    grid: undefined,
    ...input,
  };
}

function filterApplyToolInput(
  input: Pick<FilterApplyInput, "filter" | "ids"> & Partial<FilterApplyInput>,
): FilterApplyInput {
  return {
    viewerId: undefined,
    remove: undefined,
    factor: undefined,
    slices: undefined,
    planes: undefined,
    attribute: undefined,
    location: undefined,
    item: undefined,
    minimum: undefined,
    maximum: undefined,
    ...input,
  };
}

function dataManageToolInput(
  input: Pick<DataManageInput, "action"> & Partial<DataManageInput>,
): DataManageInput {
  return {
    ids: undefined,
    name: undefined,
    kind: undefined,
    points: undefined,
    closed: undefined,
    ...input,
  };
}

export { dataManageToolInput, filterApplyToolInput, styleSetToolInput, viewSetToolInput };

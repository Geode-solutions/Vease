// Local imports
import type applyFilterTool from "@vease_server/mcp/tools/filter/apply";
import type manageDataTool from "@vease_server/mcp/tools/data/manage";
import type setStyleTool from "@vease_server/mcp/tools/style/set";
import type setViewTool from "@vease_server/mcp/tools/view/set";

// Every optional input of a tool, left undefined unless given

type ApplyFilterInput = Parameters<typeof applyFilterTool.handler>[0];
type ManageDataInput = Parameters<typeof manageDataTool.handler>[0];
type SetStyleInput = Parameters<typeof setStyleTool.handler>[0];
type SetViewInput = Parameters<typeof setViewTool.handler>[0];

function applyFilterInput(
  input: Pick<ApplyFilterInput, "filter" | "ids"> & Partial<ApplyFilterInput>,
): ApplyFilterInput {
  return {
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

function manageDataInput(
  input: Pick<ManageDataInput, "action"> & Partial<ManageDataInput>,
): ManageDataInput {
  return {
    ids: undefined,
    name: undefined,
    kind: undefined,
    points: undefined,
    closed: undefined,
    ...input,
  };
}

function setStyleInput(input: Pick<SetStyleInput, "ids"> & Partial<SetStyleInput>): SetStyleInput {
  return {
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

function setViewInput(input: Pick<SetViewInput, "action"> & Partial<SetViewInput>): SetViewInput {
  return {
    id: undefined,
    componentIds: undefined,
    orientation: undefined,
    name: undefined,
    positionId: undefined,
    position: undefined,
    focalPoint: undefined,
    viewUp: undefined,
    viewAngle: undefined,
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

export { applyFilterInput, manageDataInput, setStyleInput, setViewInput };

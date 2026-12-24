/* oxlint-disable import/max-dependencies -- the registry imports every command handler */
// Local imports
import {
  applyClip,
  applyExplode,
  applyShrink,
  applySlice,
  applyThreshold,
} from "@vease/utils/controller/handlers/apply_filter";
import {
  cameraView,
  focusView,
  lookAtView,
  orientView,
  resetView,
  restoreView,
  saveView,
  setScene,
} from "@vease/utils/controller/handlers/set_view";
import {
  closeViewer,
  createViewer,
  listViewers,
  setViewerCount,
  syncViewers,
} from "@vease/utils/controller/handlers/viewers";
import {
  createHorizonStack,
  horizonStackInfo,
} from "@vease/utils/controller/handlers/horizon_stack";
import { exportProject, exportScreenshot } from "@vease/utils/controller/handlers/export";
import type { ControllerHandler } from "@vease/utils/controller/index";
import { STYLE_COMMANDS } from "@vease/utils/controller/handlers/style/index";
import { authLogin } from "@vease/utils/controller/handlers/auth_login";
import { awaitData } from "@vease/utils/controller/handlers/await_data";
import { createData } from "@vease/utils/controller/handlers/create_data";
import { dataDetails } from "@vease/utils/controller/handlers/data_details";
import { deleteData } from "@vease/utils/controller/handlers/delete_data";
import { importProjectFile } from "@vease/utils/controller/handlers/import_project";
import { listData } from "@vease/utils/controller/handlers/list_data";
import { renameData } from "@vease/utils/controller/handlers/rename_data";
import { showFeature } from "@vease/utils/controller/handlers/show_feature";
import { viewerState } from "@vease/utils/controller/handlers/viewer_state";

// One command per controller route
const commandHandlers: Record<string, ControllerHandler> = {
  "auth-login": authLogin,
  "list-data": listData,
  "data-details": dataDetails,
  "viewer-state": viewerState,
  "list-viewers": listViewers,
  "create-viewer": createViewer,
  "close-viewer": closeViewer,
  "set-viewer-count": setViewerCount,
  "sync-viewers": syncViewers,
  "import-project": importProjectFile,
  "await-data": awaitData,
  "create-data": createData,
  "rename-data": renameData,
  "delete-data": deleteData,
  "create-horizon-stack": createHorizonStack,
  "horizon-stack-info": horizonStackInfo,
  ...STYLE_COMMANDS,
  "reset-view": resetView,
  "focus-view": focusView,
  "orient-view": orientView,
  "look-at-view": lookAtView,
  "save-view": saveView,
  "restore-view": restoreView,
  "camera-view": cameraView,
  "set-scene": setScene,
  "apply-shrink": applyShrink,
  "apply-explode": applyExplode,
  "apply-slice": applySlice,
  "apply-clip": applyClip,
  "apply-threshold": applyThreshold,
  "export-screenshot": exportScreenshot,
  "export-project": exportProject,
  "show-feature": showFeature,
};

export { commandHandlers };

// Third party imports
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import { fetchRaw } from "@ogw_shared/utils/fetch_raw";
import { useAppStore } from "@ogw_front/stores/app";
import { withInstanceToken } from "@ogw_internal/utils/instance_token";

// Local imports
import { ControllerError, FAILED } from "@vease/utils/controller/errors";
import { getBackStore } from "@vease/utils/external_stores";

const PROJECT_FILENAME = "project.vease";

function isFileDownloadData(
  value: unknown,
): value is string | ArrayBuffer | ArrayBufferView<ArrayBuffer> | Blob {
  return (
    typeof value === "string" ||
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value) ||
    value instanceof Blob
  );
}

// The open project as a .vease archive
async function projectBlob(): Promise<Blob> {
  const snapshot = await useAppStore().exportStores();
  const schema = back_schemas.opengeodeweb_back.export_project;
  const backStore = getBackStore();
  const result = await fetchRaw({
    route: schema.$id,
    params: { snapshot, filename: PROJECT_FILENAME },
    method: schema.methods[0],
    baseURL: backStore.base_url,
    headers: withInstanceToken({ instance_token: true }),
  });
  if (!isFileDownloadData(result)) {
    throw new ControllerError("Unexpected export_project response type", FAILED);
  }
  return new Blob([result]);
}

export { isFileDownloadData, projectBlob };

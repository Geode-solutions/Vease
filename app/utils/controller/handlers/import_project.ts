// Third party imports
import { importProject } from "@ogw_front/composables/project_manager";

// Local imports
import type { FileName, Url } from "@ogw_front/types/files";
import { appServerHeaders, appServerUrl } from "@vease/utils/app_server_url";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

interface ImportProjectParams {
  downloadUrl: Url;
  filename: FileName;
}

async function importProjectFile(params: unknown): Promise<Record<string, never>> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are built by the load route
  const { downloadUrl, filename } = params as ImportProjectParams;
  const blob = await $fetch<Blob>(appServerUrl(downloadUrl), {
    responseType: "blob",
    headers: appServerHeaders(),
  });
  // The imported data is not the cloud project's, even if the import fails halfway
  useCloudProjectStore().clear();
  await importProject(new File([blob], filename));
  return {};
}

export { importProjectFile };

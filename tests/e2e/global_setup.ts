// Third party imports
import { consola } from "consola";

// Local imports
import { cloudApiLogLine, resolveBranchCloudApiUrl } from "./utils/cloud_api_branch";

// Points the app servers and desktop builds the tests start at the Cloud-API of the branch, when it is
// Deployed: they read NUXT_PUBLIC_CLOUD_API_URL from the env they inherit
// oxlint-disable-next-line import/no-default-export -- Playwright runs the default export, like the config
export default async function globalSetup(): Promise<void> {
  const resolved = await resolveBranchCloudApiUrl(process.env);
  if (resolved.url !== undefined) {
    process.env.NUXT_PUBLIC_CLOUD_API_URL = resolved.url;
  }
  consola.info(cloudApiLogLine(resolved, process.env.NUXT_PUBLIC_CLOUD_API_URL));
}

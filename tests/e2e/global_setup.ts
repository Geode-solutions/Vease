// Third party imports
import { consola } from "consola";

// Local imports
import { cloudApiLogLine, resolveBranchCloudApiUrl } from "./utils/cloud_api_branch";

// Points the app servers and desktop builds the tests start at the Cloud-API of the branch.
// They read NUXT_PUBLIC_CLOUD_API_URL from the env they inherit.
// oxlint-disable-next-line import/no-default-export -- Playwright runs the default export, like the config
export default async function globalSetup(): Promise<void> {
  const chosen = await resolveBranchCloudApiUrl(process.env);
  if (chosen.kind === "branch") {
    process.env.NUXT_PUBLIC_CLOUD_API_URL = chosen.url;
  }
  consola.info(cloudApiLogLine(chosen));
}

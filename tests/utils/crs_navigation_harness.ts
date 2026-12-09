// Local imports
import crsNavigationPlugin from "@vease/plugins/crs_navigation.client";
import { useNuxtApp } from "#app/nuxt";
import { useRouter } from "#app/composables/router";

// Opens the given page, then runs the crs navigation plugin on it
async function startOn(path: string): Promise<void> {
  await useRouter().push(path);
  await crsNavigationPlugin(useNuxtApp());
}

export { startOn };

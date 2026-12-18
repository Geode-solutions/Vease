import { consola } from "consola";
import { createExtensionHost } from "@vease/utils/extension_runtime/host";
import { useExtensionsStore } from "@vease/stores/extensions";

export default defineNuxtPlugin((nuxtApp) => {
  useExtensionsStore().setExtensionHost(createExtensionHost(nuxtApp.vueApp, nuxtApp.$pinia));

  consola.info("[Vease] Extension system initialized");
});

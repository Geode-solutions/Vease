// Third party imports
import { type Pinia, disposePinia } from "pinia";
import type { App } from "vue";
import { consola } from "consola";
import { liveQuery } from "dexie";

// Local imports
import type { ExtensionContext, ExtensionHost, ExtensionRuntime } from "@ogw_front/stores/app";
import { API_VERSION } from "@vease/utils/extension_api/contract";
import { createExtensionAPI } from "@vease/utils/extension_api/create";
import { createExtensionPinia } from "@vease/utils/extension_runtime/pinia";
import { shareExtensionModules } from "@vease/utils/extension_runtime/modules";
import { transformExtensionCode } from "@vease/utils/extension_code_transformer";
import { vueExports } from "@vease/utils/extension_runtime/vue_exports";

// A failing step is logged: the next ones still run
async function runStep(
  { id }: ExtensionContext,
  name: string,
  step: () => Promise<void> | void,
): Promise<void> {
  try {
    await step();
  } catch (error) {
    consola.error(`[ExtensionHost] Failed to remove the ${name} of extension "${id}":`, error);
  }
}

// One runtime per load of an extension: its modules, its pinia and its api are never shared
function createRuntime(context: ExtensionContext, app: App, hostPinia: Pinia): ExtensionRuntime {
  const loadId = crypto.randomUUID();
  const { pinia, piniaModule } = createExtensionPinia(app, hostPinia);
  const removeModules = shareExtensionModules(loadId, {
    vue: vueExports,
    pinia: piniaModule,
    // Extensions query the database of the app: their live queries must come from the same Dexie
    dexie: { liveQuery },
  });
  const { api, dispose: disposeApi } = createExtensionAPI(context);

  async function dispose(): Promise<void> {
    await runStep(context, "registrations", disposeApi);
    await runStep(context, "stores", () => {
      disposePinia(pinia);
    });
    await runStep(context, "shared modules", removeModules);
  }

  return {
    api,
    transformCode: (code) => transformExtensionCode(code, loadId),
    dispose,
  };
}

function createExtensionHost(app: App, hostPinia: Pinia): ExtensionHost {
  return {
    apiVersion: API_VERSION,
    createRuntime: (context) => createRuntime(context, app, hostPinia),
  };
}

export { createExtensionHost };

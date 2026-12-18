// Third party imports
import { type App, createApp } from "vue";
import { type Pinia, createPinia, defineStore, setActivePinia } from "pinia";

// Local imports
import { createExtensionPinia } from "@vease/utils/extension_runtime/pinia";

const APP_KEY = "key";
const APP_VALUE = "from-app";

type Extension = { app: App; hostPinia: Pinia } & ReturnType<typeof createExtensionPinia>;

function createExtension(): Extension {
  const app = createApp({ render: () => undefined });
  const hostPinia = createPinia();
  app.use(hostPinia);
  app.provide(APP_KEY, APP_VALUE);
  setActivePinia(hostPinia);
  return { app, hostPinia, ...createExtensionPinia(app, hostPinia) };
}

const useHostStore = defineStore("host", () => ({ value: "host" }));

export { APP_KEY, APP_VALUE, createExtension, useHostStore };

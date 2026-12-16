// Third party imports
import type { Pinia, PiniaPlugin } from "pinia";
import type { App } from "vue";

// Local imports
import { piniaExports } from "@vease/utils/extension_runtime/pinia_exports";

type ExtensionPiniaModule = Omit<typeof piniaExports, "createPinia" | "setActivePinia">;

const { createPinia, defineStore, setActivePinia, ...sharedExports } = piniaExports;

function keepHostPiniaActive(hostPinia: Pinia): PiniaPlugin {
  return ({ store }): void => {
    store.$onAction(() => {
      setActivePinia(hostPinia);
    }, true);
  };
}

function bindStoreToPinia(definition: unknown, pinia: Pinia, hostPinia: Pinia): unknown {
  if (typeof definition !== "function") {
    throw new TypeError("defineStore did not return a store definition");
  }
  const useStore = definition;
  const storeId: unknown = Reflect.get(useStore, "$id");
  function useExtensionStore(): unknown {
    const store: unknown = Reflect.apply(useStore, undefined, [pinia]);
    setActivePinia(hostPinia);
    return store;
  }
  return Object.assign(useExtensionStore, { $id: storeId });
}

function createExtensionDefineStore(pinia: Pinia, hostPinia: Pinia): typeof defineStore {
  return new Proxy(defineStore, {
    apply(target, thisArg, args): unknown {
      return bindStoreToPinia(Reflect.apply(target, thisArg, args), pinia, hostPinia);
    },
  });
}

function createExtensionPinia(
  app: App,
  hostPinia: Pinia,
): { pinia: Pinia; piniaModule: ExtensionPiniaModule } {
  const pinia = createPinia();
  Reflect.set(pinia, "_a", app);
  pinia.use(keepHostPiniaActive(hostPinia));
  const piniaModule = {
    ...sharedExports,
    defineStore: createExtensionDefineStore(pinia, hostPinia),
    getActivePinia: (): Pinia => pinia,
  };
  return { pinia, piniaModule };
}

export { createExtensionPinia };

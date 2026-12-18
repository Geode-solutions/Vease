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
    try {
      return Reflect.apply(useStore, undefined, [pinia]);
    } finally {
      setActivePinia(hostPinia);
    }
  }
  return Object.assign(useExtensionStore, { $id: storeId });
}

// Pinia makes the pinia of the store active before each getter of an options store
function keepHostPiniaActiveInGetter(getter: unknown, hostPinia: Pinia): unknown {
  if (typeof getter !== "function") {
    return getter;
  }
  const originalGetter = getter;
  function hostGetter(this: unknown, ...args: unknown[]): unknown {
    setActivePinia(hostPinia);
    return Reflect.apply(originalGetter, this, args);
  }
  return hostGetter;
}

function keepHostPiniaActiveInGetters(options: unknown, hostPinia: Pinia): unknown {
  if (typeof options !== "object" || options === null) {
    return options;
  }
  const getters: unknown = Reflect.get(options, "getters");
  if (typeof getters !== "object" || getters === null) {
    return options;
  }
  const hostGetters = Object.fromEntries(
    Object.entries(getters).map(([name, getter]) => [
      name,
      keepHostPiniaActiveInGetter(getter, hostPinia),
    ]),
  );
  return { ...options, getters: hostGetters };
}

function createExtensionDefineStore(pinia: Pinia, hostPinia: Pinia): typeof defineStore {
  return new Proxy(defineStore, {
    apply(target, thisArg, [id, setupOrOptions, setupOptions]): unknown {
      const definition: unknown = Reflect.apply(target, thisArg, [
        id,
        keepHostPiniaActiveInGetters(setupOrOptions, hostPinia),
        setupOptions,
      ]);
      return bindStoreToPinia(definition, pinia, hostPinia);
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

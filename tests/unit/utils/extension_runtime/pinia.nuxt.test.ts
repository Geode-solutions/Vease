// Third party imports
import { describe, expect, test, vi } from "vitest";
import { getActivePinia } from "pinia";
import { inject } from "vue";

// Local imports
import {
  APP_KEY,
  APP_VALUE,
  createExtension,
  useHostStore,
} from "@vease_tests/utils/extension_pinia_harness";

const STORE_ID = "counter";

vi.setConfig({ testTimeout: 10_000 });

describe("createExtensionPinia", () => {
  test("an extension store lives in the extension pinia", () => {
    const { hostPinia, pinia, piniaModule } = createExtension();
    const useCounter = piniaModule.defineStore(STORE_ID, () => ({ count: 0 }));
    useCounter();

    expect(Object.keys(pinia.state.value)).toContain(STORE_ID);
    expect(Object.keys(hostPinia.state.value)).not.toContain(STORE_ID);
  });

  test("a store setup can inject from the app", () => {
    const { piniaModule } = createExtension();
    const useInjected = piniaModule.defineStore("injected", () => ({
      injected: inject(APP_KEY),
    }));

    expect(useInjected().injected).toBe(APP_VALUE);
  });

  test("using an extension store leaves the host pinia active", () => {
    const { hostPinia, piniaModule } = createExtension();
    const useCounter = piniaModule.defineStore(STORE_ID, () => ({ count: 0 }));
    useCounter();

    expect(getActivePinia()).toBe(hostPinia);
  });

  test("a host store first used inside an extension action lands in the host pinia", () => {
    const { hostPinia, pinia, piniaModule } = createExtension();
    const useCounter = piniaModule.defineStore(STORE_ID, () => ({
      readHost: (): string => useHostStore().value,
    }));

    expect(useCounter().readHost()).toBe("host");
    expect(Object.keys(hostPinia.state.value)).toContain("host");
    expect(Object.keys(pinia.state.value)).not.toContain("host");
    expect(getActivePinia()).toBe(hostPinia);
  });

  test("a host store first used after an extension action lands in the host pinia", async () => {
    const { hostPinia, pinia, piniaModule } = createExtension();
    const useCounter = piniaModule.defineStore(STORE_ID, () => ({
      readHostLater: async (): Promise<string> => {
        await Promise.resolve();
        return useHostStore().value;
      },
    }));

    await expect(useCounter().readHostLater()).resolves.toBe("host");
    expect(Object.keys(hostPinia.state.value)).toContain("host");
    expect(Object.keys(pinia.state.value)).not.toContain("host");
    expect(getActivePinia()).toBe(hostPinia);
  });

  test("a host store first used right after an extension action lands in the host pinia", () => {
    const { hostPinia, pinia, piniaModule } = createExtension();
    const useCounter = piniaModule.defineStore(STORE_ID, () => ({ ping: (): string => "pong" }));
    useCounter().ping();
    useHostStore();

    expect(Object.keys(hostPinia.state.value)).toContain("host");
    expect(Object.keys(pinia.state.value)).not.toContain("host");
  });

  test("an explicit pinia argument is ignored", () => {
    const { hostPinia, pinia, piniaModule } = createExtension();
    const useCounter = piniaModule.defineStore(STORE_ID, () => ({ count: 0 }));
    const store = useCounter(hostPinia);

    expect(store).toBe(useCounter());
    expect(Object.keys(pinia.state.value)).toContain(STORE_ID);
    expect(Object.keys(hostPinia.state.value)).not.toContain(STORE_ID);
  });

  test("the store definition keeps its id", () => {
    const { piniaModule } = createExtension();
    const useCounter = piniaModule.defineStore(STORE_ID, () => ({ count: 0 }));

    expect(useCounter.$id).toBe(STORE_ID);
  });

  test("an options store works", () => {
    const { pinia, piniaModule } = createExtension();
    const useCounter = piniaModule.defineStore(STORE_ID, {
      state: () => ({ count: 1 }),
      getters: { double: (state) => state.count * 2 },
    });

    expect(useCounter().double).toBe(2);
    expect(Object.keys(pinia.state.value)).toContain(STORE_ID);
  });

  test("two extensions with the same store id do not share it", () => {
    const first = createExtension();
    const second = createExtension();
    const useFirst = first.piniaModule.defineStore(STORE_ID, () => ({ count: 0 }));
    const useSecond = second.piniaModule.defineStore(STORE_ID, () => ({ count: 0 }));
    useFirst().count = 5;

    expect(useSecond().count).toBe(0);
  });

  test("the module gives no way to change pinia", () => {
    const { pinia, piniaModule } = createExtension();

    expect(piniaModule).not.toHaveProperty("setActivePinia");
    expect(piniaModule).not.toHaveProperty("createPinia");
    expect(piniaModule.getActivePinia()).toBe(pinia);
  });

  test("the module keeps the other exports of pinia", () => {
    const { piniaModule } = createExtension();

    expect(piniaModule.storeToRefs).toBeTypeOf("function");
    expect(piniaModule.mapState).toBeTypeOf("function");
  });
});

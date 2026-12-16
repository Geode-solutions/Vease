// Third party imports
import { describe, expect, test, vi } from "vitest";
import { consola } from "consola";

// Local imports
import {
  FAILING_STORE_MODULE,
  STORE_MODULE,
  createTestHost,
  importExtensionCode,
  sharedModuleIds,
  toExtensionAPI,
  useExtensionStore,
} from "@vease_tests/utils/extension_host_harness";
import {
  MODELING,
  OTHER,
  registerEverything,
  registeredBy,
} from "@vease_tests/utils/extension_api_harness";
import { API_VERSION } from "@vease/utils/extension_api/contract";
import { importTransformedModule } from "@vease_tests/utils/extension_modules_harness";

vi.setConfig({ testTimeout: 10_000 });

const COUNT = 5;

describe("the extension host", () => {
  test("accepts the api version of Vease", () => {
    const { host } = createTestHost();

    expect(host.apiVersion).toBe(API_VERSION);
  });

  test("gives each runtime its own api", () => {
    const { host } = createTestHost();
    const first = host.createRuntime(MODELING);
    const second = host.createRuntime(MODELING);

    expect(first.api).not.toBe(second.api);
  });

  test("gives each runtime its own pinia", async () => {
    const { host, hostPinia } = createTestHost();
    const first = await importExtensionCode(
      host.createRuntime(MODELING).transformCode(STORE_MODULE),
    );
    const second = await importExtensionCode(host.createRuntime(OTHER).transformCode(STORE_MODULE));
    Reflect.set(useExtensionStore(first, "useCounter"), "count", COUNT);

    expect(Reflect.get(useExtensionStore(second, "useCounter"), "count")).toBe(0);
    expect(Object.keys(hostPinia.state.value)).not.toContain("counter");
  });

  test("a runtime of the same extension starts with fresh stores", async () => {
    const { host } = createTestHost();
    const first = host.createRuntime(MODELING);
    const firstModule = await importExtensionCode(first.transformCode(STORE_MODULE));
    Reflect.set(useExtensionStore(firstModule, "useCounter"), "count", COUNT);
    await first.dispose();

    const secondModule = await importExtensionCode(
      host.createRuntime(MODELING).transformCode(STORE_MODULE),
    );

    expect(Reflect.get(useExtensionStore(secondModule, "useCounter"), "count")).toBe(0);
  });

  test("shares only live queries of dexie", async () => {
    const { host } = createTestHost();
    const code = host.createRuntime(MODELING).transformCode('export * from "dexie";');
    const dexie = await importTransformedModule(code);

    expect(Object.keys(dexie)).toStrictEqual(["liveQuery"]);
  });

  test("dispose removes the modules, the registrations and the stores of the runtime", async () => {
    const { host } = createTestHost();
    const before = sharedModuleIds();
    const runtime = host.createRuntime(MODELING);
    const module = await importExtensionCode(runtime.transformCode(STORE_MODULE));
    useExtensionStore(module, "useCounter");
    await registerEverything(toExtensionAPI(runtime.api), MODELING);

    expect(sharedModuleIds()).toHaveLength(before.length + 1);
    await expect(registeredBy(MODELING)).resolves.toMatchObject({ tools: ["modeling_tool"] });

    await runtime.dispose();

    expect(sharedModuleIds()).toStrictEqual(before);
    await expect(registeredBy(MODELING)).resolves.toStrictEqual({
      tools: [],
      tabs: [],
      microservices: [],
      stores: [],
      database: false,
    });
    expect(Reflect.get(module, "disposals")).toStrictEqual(["counter"]);
  });

  test("dispose leaves the runtimes of other extensions alone", async () => {
    const { host } = createTestHost();
    const first = host.createRuntime(MODELING);
    const second = host.createRuntime(OTHER);
    await registerEverything(toExtensionAPI(first.api), MODELING);
    await registerEverything(toExtensionAPI(second.api), OTHER);
    await first.dispose();

    await expect(registeredBy(OTHER)).resolves.toMatchObject({ tools: ["other_tool"] });
  });

  test("a failing store disposal does not stop the removal of the modules", async () => {
    const { host } = createTestHost();
    const before = sharedModuleIds();
    const errors = vi.spyOn(consola, "error").mockReturnValue(undefined);
    const runtime = host.createRuntime(MODELING);
    const module = await importExtensionCode(runtime.transformCode(FAILING_STORE_MODULE));
    useExtensionStore(module, "useFailing");

    await expect(runtime.dispose()).resolves.toBeUndefined();

    expect(sharedModuleIds()).toStrictEqual(before);
    expect(errors).toHaveBeenCalledWith(
      expect.stringContaining("modeling"),
      expect.objectContaining({ message: "store disposal failed" }),
    );
  });
});

// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { Dexie } from "dexie";
import { consola } from "consola";
import { useAppStore } from "@ogw_front/stores/app";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import {
  COMPONENT,
  MODELING,
  OTHER,
  exposedStores,
  fakeMicroservice,
  registerEverything,
  registeredBy,
} from "@vease_tests/utils/extension_api_harness";
import { API_VERSION } from "@vease/utils/extension_api/contract";
import { createExtensionAPI } from "@vease/utils/extension_api/create";
import { setupActivePinia } from "@vease_tests/utils";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

const GROUPS = [
  "app",
  "tools",
  "tabs",
  "data",
  "viewer",
  "feedback",
  "back",
  "microservice",
  "database",
  "stores",
] as const;
const NOTHING = { tools: [], tabs: [], microservices: [], stores: [], database: false };
const EVERYTHING = {
  tools: ["other_tool"],
  tabs: ["other_tab"],
  microservices: ["other_service"],
  stores: ["other_store"],
  database: true,
};

vi.setConfig({ testTimeout: 10_000 });

describe("the extension api", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("the api is frozen", () => {
    const { api } = createExtensionAPI(MODELING);

    expect(Object.isFrozen(api)).toBe(true);
    expect(Object.keys(api)).toStrictEqual(["apiVersion", ...GROUPS]);
    expect(GROUPS.filter((group) => !Object.isFrozen(api[group]))).toStrictEqual([]);
  });

  test("exposes no store", () => {
    const { api } = createExtensionAPI(MODELING);

    expect(exposedStores(api)).toStrictEqual([]);
  });

  test("gives its version", () => {
    expect(API_VERSION).toBe("2.0.0");
    expect(createExtensionAPI(MODELING).api.apiVersion).toBe("2.0.0");
  });

  test("app follows the infra store", () => {
    const { app } = createExtensionAPI(MODELING).api;
    const infraStore = useInfraStore();
    infraStore.set_domain_name("cloud.example");

    expect(app.mode).toBe(infraStore.app_mode);
    expect(app.domainName).toBe("cloud.example");
    expect(app.microserviceDomainName).toBe("cloud.example");

    infraStore.set_domain_name("localhost");

    expect(app.domainName).toBe("localhost");
    expect(app.microserviceDomainName).toBe("127.0.0.1");
  });

  test("feedback shows each kind of message, the errors under the extension id", () => {
    const { feedback } = createExtensionAPI(MODELING).api;
    feedback.warning("careful");
    feedback.error("broken");
    feedback.success("done");

    expect(useFeedbackStore().feedbacks).toMatchObject([
      { type: "warning", description: "careful" },
      { type: "error", name: MODELING.id, description: "broken", code: 0, route: "" },
      { type: "success", description: "done" },
    ]);
  });

  test("stores are registered under the extension and its version", () => {
    const appStore = useAppStore();
    const register = vi.spyOn(appStore, "registerExtensionStore");
    const store = { $id: "classification" };
    createExtensionAPI(MODELING).api.stores.register(store);

    expect(register).toHaveBeenCalledExactlyOnceWith(MODELING.id, MODELING.version, store);
  });

  test("dispose removes everything it registered", async () => {
    const modeling = createExtensionAPI(MODELING);
    const other = createExtensionAPI(OTHER);
    await registerEverything(modeling.api, MODELING);
    await registerEverything(other.api, OTHER);
    await modeling.dispose();

    await expect(registeredBy(MODELING)).resolves.toStrictEqual(NOTHING);
    await expect(registeredBy(OTHER)).resolves.toStrictEqual(EVERYTHING);

    await other.dispose();
  });

  test("dispose goes on when one removal fails", async () => {
    const logged = vi.spyOn(consola, "error").mockReturnValue(undefined);
    const failure = new Error("stuck");
    const { api, dispose } = createExtensionAPI(MODELING);
    await registerEverything(api, MODELING);
    vi.spyOn(useUserInterfaceStore(), "unregisterToolsByExtension").mockImplementation(() => {
      throw failure;
    });
    vi.spyOn(Dexie, "delete").mockRejectedValueOnce(failure);

    await expect(dispose()).resolves.toBeUndefined();
    await expect(registeredBy(MODELING)).resolves.toStrictEqual({
      ...NOTHING,
      tools: ["modeling_tool"],
      database: true,
    });
    expect(logged.mock.calls).toStrictEqual([
      [expect.stringContaining("tools"), failure],
      [expect.stringContaining("database"), failure],
    ]);
  });

  test("dispose removes what an install that failed halfway registered", async () => {
    const infraStore = useInfraStore();
    infraStore.register_microservice(fakeMicroservice("back"));
    const { api, dispose } = createExtensionAPI(MODELING);
    api.tools.register({ id: "modeling_tool", component: COMPONENT });

    await expect(api.microservice.register(fakeMicroservice("back"))).rejects.toThrow(
      "already exists",
    );

    await dispose();

    expect(useUserInterfaceStore().toolsDefinitions).toStrictEqual([]);
    expect(infraStore.microservices.map(({ $id }) => $id)).toStrictEqual(["back"]);
  });
});

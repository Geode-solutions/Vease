// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { Status } from "@ogw_front/utils/status";
import { getRequestHeader } from "h3";
import { registerEndpoint } from "@nuxt/test-utils/runtime";
import { useBackStore } from "@ogw_front/stores/back";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import { MODELING, OTHER, fakeMicroservice } from "@vease_tests/utils/extension_api_harness";
import { createBack, createMicroservice } from "@vease/utils/extension_api/microservice";
import { setupActivePinia } from "@vease_tests/utils";

const SCHEMA = {
  $id: "/compute",
  methods: ["POST"],
  type: "object",
  properties: { name: { type: "string" } },
  required: ["name"],
  additionalProperties: false,
};
const PARAMS = { name: "voi" };

vi.setConfig({ testTimeout: 10_000 });

describe("extension api microservice", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("gives the ports of the loader and the statuses", () => {
    const { microservice } = createMicroservice(MODELING);

    expect(microservice.port).toBe("5001");
    expect(microservice.serverPort).toBe("3001");
    expect(microservice.Status).toStrictEqual(Status);
    expect(createMicroservice(OTHER).microservice.serverPort).toBeUndefined();
  });

  test("register connects only its store once the back-end is created", async () => {
    const infraStore = useInfraStore();
    const back = fakeMicroservice("back");
    infraStore.register_microservice(back);
    infraStore.set_status(Status.CREATED);
    const store = fakeMicroservice("compute");
    await createMicroservice(MODELING).microservice.register(store);

    expect(infraStore.microservices.map(({ $id }) => $id)).toStrictEqual(["back", "compute"]);
    expect(store.connect).toHaveBeenCalledExactlyOnceWith();
    expect(back.connect).not.toHaveBeenCalled();
  });

  test.each([Status.NOT_CREATED, Status.CREATING])(
    "register leaves the connection to the back-end creation when %s",
    async (status) => {
      const infraStore = useInfraStore();
      infraStore.set_status(status);
      const store = fakeMicroservice("compute");
      await createMicroservice(MODELING).microservice.register(store);

      expect(store.connect).not.toHaveBeenCalled();

      await infraStore.create_connection();

      expect(store.connect).toHaveBeenCalledExactlyOnceWith();
    },
  );

  test("refuses an id already registered, its own included", async () => {
    const infraStore = useInfraStore();
    infraStore.register_microservice(fakeMicroservice("back"));
    const { microservice, dispose } = createMicroservice(MODELING);
    const message = 'The microservice "back" already exists';

    await expect(microservice.register(fakeMicroservice("back"))).rejects.toThrow(message);

    dispose();

    expect(infraStore.microservices.map(({ $id }) => $id)).toStrictEqual(["back"]);

    await microservice.register(fakeMicroservice("compute"));

    await expect(microservice.register(fakeMicroservice("compute"))).rejects.toThrow(
      'The microservice "compute" already exists',
    );
    expect(infraStore.microservices).toHaveLength(2);
  });

  test("a failed connection goes to the caller, and dispose still unregisters", async () => {
    const infraStore = useInfraStore();
    infraStore.set_status(Status.CREATED);
    const store = fakeMicroservice("compute");
    store.connect.mockRejectedValue(new Error("unreachable"));
    const { microservice, dispose } = createMicroservice(MODELING);

    await expect(microservice.register(store)).rejects.toThrow("unreachable");

    dispose();

    expect(infraStore.microservices).toStrictEqual([]);
  });

  test("request needs a registered microservice", async () => {
    const { microservice, dispose } = createMicroservice(MODELING);
    const message = "No microservice is registered";

    await expect(microservice.request(SCHEMA, PARAMS)).rejects.toThrow(message);

    await microservice.register(fakeMicroservice("compute"));
    dispose();

    await expect(microservice.request(SCHEMA, PARAMS)).rejects.toThrow(message);
  });

  test("request goes to the registered store and counts in it", async () => {
    registerEndpoint("/compute_service/compute", { method: "POST", handler: () => ({ size: 4 }) });
    const store = fakeMicroservice("compute_service");
    const { microservice } = createMicroservice(MODELING);
    await microservice.register(store);
    const onResponse = vi.fn<(response: { size: number }) => void>();
    const response = await microservice.request<{ size: number }>(SCHEMA, PARAMS, {
      response_function: onResponse,
    });

    expect(response).toStrictEqual({ size: 4 });
    expect(onResponse).toHaveBeenCalledExactlyOnceWith({ size: 4 });
    expect(store.start_request).toHaveBeenCalledExactlyOnceWith();
    expect(store.stop_request).toHaveBeenCalledExactlyOnceWith();
  });

  test("request sends the instance token to the registered store", async () => {
    useInfraStore().set_microservices_token("instance-token");
    const authorizations: (string | undefined)[] = [];
    registerEndpoint("/compute_service/compute", {
      method: "POST",
      handler: (event) => {
        authorizations.push(getRequestHeader(event, "authorization"));
        return { size: 4 };
      },
    });
    const { microservice } = createMicroservice(MODELING);
    await microservice.register(fakeMicroservice("compute_service"));
    await microservice.request(SCHEMA, PARAMS);

    expect(authorizations).toStrictEqual(["Bearer instance-token"]);
  });
});

describe("extension api back", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("gives the schemas of the back-ends", () => {
    const { schemas } = createBack();

    expect(schemas.opengeodeweb_back.ping.$id).toBe("opengeodeweb_back/ping");
    expect(schemas.vease_back.healthcheck).toBeDefined();
  });

  test("request goes through the back store", async () => {
    const request = vi.spyOn(useBackStore(), "request").mockResolvedValue({ size: 4 });

    await expect(createBack().request<{ size: number }>(SCHEMA, PARAMS)).resolves.toStrictEqual({
      size: 4,
    });
    expect(request).toHaveBeenCalledExactlyOnceWith({ schema: SCHEMA, params: PARAMS });
  });
});

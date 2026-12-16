import type {
  ExtensionAPI,
  ExtensionMicroservice,
  RequestCallbacks,
  RequestSchema,
} from "./contract";
import type { ExtensionContext } from "@ogw_front/stores/app";
import { Status } from "@ogw_front/utils/status";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import { useBackStore } from "@ogw_front/stores/back";
import { useHttpTransport } from "@ogw_internal/stores/microservice";
import { useInfraStore } from "@ogw_front/stores/infra";
import vease_back_schemas from "@geode/vease-back/vease_back_typed_schemas.js";

// The extension says what its schema answers: the request functions infer it from there
type Answering<Response> = RequestSchema & { readonly __response?: Response };

async function requestBack<Response>(schema: RequestSchema, params?: object): Promise<Response> {
  const typedSchema: Answering<Response> = schema;
  const response = await useBackStore().request({ schema: typedSchema, params: { ...params } });
  return response;
}

function createBack(): ExtensionAPI["back"] {
  return {
    schemas: {
      opengeodeweb_back: back_schemas.opengeodeweb_back,
      vease_back: vease_back_schemas.vease_back,
    },
    request: requestBack,
  };
}

function createMicroservice({ port, serverPort }: ExtensionContext): {
  microservice: ExtensionAPI["microservice"];
  dispose: () => void;
} {
  let registered: ExtensionMicroservice[] = [];

  async function register(store: ExtensionMicroservice): Promise<void> {
    const infraStore = useInfraStore();
    if (infraStore.microservices.some(({ $id }) => $id === store.$id)) {
      throw new Error(`The microservice "${store.$id}" already exists`);
    }
    infraStore.register_microservice(store);
    registered.push(store);
    // Before that, the creation of the back-end connects every registered microservice
    if (infraStore.status === Status.CREATED) {
      await store.connect();
    }
  }

  async function request<Response>(
    schema: RequestSchema,
    params?: object,
    callbacks?: RequestCallbacks<Response>,
  ): Promise<Response> {
    const store = registered.at(-1);
    if (store === undefined) {
      throw new Error("No microservice is registered");
    }
    const typedSchema: Answering<Response> = schema;
    const transport = useHttpTransport(store.$id, () => store.base_url, store);
    const response = await transport.request(
      { schema: typedSchema, params: { ...params } },
      callbacks,
    );
    return response;
  }

  function dispose(): void {
    const infraStore = useInfraStore();
    for (const { $id } of registered) {
      infraStore.unregister_microservice($id);
    }
    registered = [];
  }

  return { microservice: { port, serverPort, Status, register, request }, dispose };
}

export { createBack, createMicroservice };

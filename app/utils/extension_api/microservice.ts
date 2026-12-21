import type {
  ExtensionAPI,
  ExtensionMicroservice,
  RequestCallbacks,
  RequestSchema,
} from "./contract";
import type { ExtensionContext } from "@ogw_front/stores/app";
import { Status } from "@ogw_front/utils/status";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import { createMicroserviceEvents } from "./microservice_events";
import { useBackStore } from "@ogw_front/stores/back";
import { useHttpTransport } from "@ogw_internal/stores/microservice";
import { useInfraStore } from "@ogw_front/stores/infra";
import vease_back_schemas from "@geode/vease-back/vease_back_typed_schemas.js";
import { withInstanceToken } from "@ogw_internal/utils/instance_token";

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

// Through the transport of the app: the request counts in the store and sends the instance token
async function requestMicroservice<Response>(
  store: ExtensionMicroservice,
  schema: RequestSchema,
  params?: object,
  callbacks?: RequestCallbacks<Response>,
): Promise<Response> {
  const typedSchema: Answering<Response> = schema;
  const transport = useHttpTransport(store.$id, () => store.base_url, store, {
    instance_token: true,
  });
  const response = await transport.request(
    { schema: typedSchema, params: { ...params } },
    callbacks,
  );
  return response;
}

function createMicroservice({ port, serverPort }: ExtensionContext): {
  microservice: ExtensionAPI["microservice"];
  dispose: () => void;
} {
  let registered: ExtensionMicroservice[] = [];

  // The requests and the event streams go to the last registered microservice
  function registeredStore(): ExtensionMicroservice {
    const store = registered.at(-1);
    if (store === undefined) {
      throw new Error("No microservice is registered");
    }
    return store;
  }
  const { events, dispose: closeEvents } = createMicroserviceEvents(registeredStore);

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
    const response = await requestMicroservice(registeredStore(), schema, params, callbacks);
    return response;
  }

  // The instance token, for the requests that do not go through `request`. Like `request`, it needs
  // A registered microservice
  function authHeaders(): Record<string, string> {
    registeredStore();
    return withInstanceToken({ instance_token: true });
  }

  function dispose(): void {
    closeEvents();
    const infraStore = useInfraStore();
    for (const { $id } of registered) {
      infraStore.unregister_microservice($id);
    }
    registered = [];
  }

  return {
    microservice: { port, serverPort, Status, register, request, events, authHeaders },
    dispose,
  };
}

export { createBack, createMicroservice };

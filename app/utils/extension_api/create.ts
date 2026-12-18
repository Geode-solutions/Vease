import { API_VERSION, type ExtensionAPI } from "./contract";
import { type ExtensionContext, useAppStore } from "@ogw_front/stores/app";
import { createBack, createMicroservice } from "./microservice";
import { createTabs, createTools } from "./ui";
import { consola } from "consola";
import { createData } from "./data";
import { createDatabase } from "./database";
import { createViewer } from "./viewer";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useInfraStore } from "@ogw_front/stores/infra";

function createApp(): ExtensionAPI["app"] {
  return {
    get mode(): string {
      return useInfraStore().app_mode;
    },
    get domainName(): string {
      return useInfraStore().domain_name;
    },
    get microserviceDomainName(): string {
      return useInfraStore().microservice_domain_name;
    },
  };
}

function createFeedback({ id }: ExtensionContext): ExtensionAPI["feedback"] {
  return {
    warning: (message): void => {
      useFeedbackStore().add_warning(message);
    },
    error: (message): void => {
      useFeedbackStore().add_error(0, "", id, message);
    },
    success: (message): void => {
      useFeedbackStore().add_success(message);
    },
  };
}

function createStores({ id, version }: ExtensionContext): {
  stores: ExtensionAPI["stores"];
  dispose: () => void;
} {
  return {
    stores: {
      register: (store): void => {
        useAppStore().registerExtensionStore(id, version, store);
      },
    },
    dispose: (): void => {
      useAppStore().unregisterExtensionStores(id);
    },
  };
}

// The api of one extension, and what removes everything the extension registered through it
function createExtensionAPI(context: ExtensionContext): {
  api: ExtensionAPI;
  dispose: () => Promise<void>;
} {
  const { tools, dispose: disposeTools } = createTools(context);
  const { tabs, dispose: disposeTabs } = createTabs(context);
  const { microservice, dispose: disposeMicroservice } = createMicroservice(context);
  const { database, dispose: disposeDatabase } = createDatabase(context);
  const { stores, dispose: disposeStores } = createStores(context);

  const api: ExtensionAPI = Object.freeze({
    apiVersion: API_VERSION,
    app: Object.freeze(createApp()),
    tools: Object.freeze(tools),
    tabs: Object.freeze(tabs),
    data: Object.freeze(createData()),
    viewer: Object.freeze(createViewer()),
    feedback: Object.freeze(createFeedback(context)),
    back: Object.freeze(createBack()),
    microservice: Object.freeze(microservice),
    database: Object.freeze(database),
    stores: Object.freeze(stores),
  });

  const removals = {
    tools: disposeTools,
    tabs: disposeTabs,
    microservice: disposeMicroservice,
    stores: disposeStores,
    database: disposeDatabase,
  };

  // A failing removal is logged: the others still run
  async function dispose(): Promise<void> {
    await Promise.all(
      Object.entries(removals).map(async ([name, remove]) => {
        try {
          await remove();
        } catch (error) {
          consola.error(
            `[ExtensionAPI] Failed to remove the ${name} of extension "${context.id}":`,
            error,
          );
        }
      }),
    );
  }

  return { api, dispose };
}

export { createExtensionAPI };

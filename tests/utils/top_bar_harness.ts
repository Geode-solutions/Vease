// Third party imports
import { VLayout } from "vuetify/components";
import { vi } from "vitest";

// Local imports
import TopBar from "@vease/components/Layout/TopBar.vue";
import { getInfraStore } from "@vease/utils/external_stores";
import { mountWithPlugins } from "@vease_tests/utils";

// Requires the test file to vi.mock @vease/utils/external_stores
function mockInfraStore(connected = true): void {
  const infraStoreStub = {
    microservices_connected: connected,
    microservices_busy: false,
    microservices: [],
    register_microservice: vi.fn<() => void>(),
    unregister_microservice: vi.fn<() => void>(),
    create_connection: vi.fn<() => Promise<void>>(),
  };
  vi.mocked(getInfraStore).mockReturnValue(
    // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for casting a plain mock object to a Pinia store return type
    infraStoreStub as unknown as ReturnType<typeof getInfraStore>,
  );
}

function mountTopBar(): ReturnType<typeof mountWithPlugins> {
  return mountWithPlugins(
    {
      components: { TopBar, VLayout },
      template: "<v-layout><TopBar /></v-layout>",
    },
    {
      global: {
        stubs: {
          VMenu: {
            template: "<div><slot name='activator' :props='{}' /><slot /></div>",
          },
        },
      },
      attachTo: document.body,
    },
  );
}

export { mockInfraStore, mountTopBar };

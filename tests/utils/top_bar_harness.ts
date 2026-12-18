// Third party imports
import { VLayout } from "vuetify/components";
import { vi } from "vitest";

// Local imports
import TopBar from "@vease/components/Layout/TopBar.vue";
import { getInfraStore } from "@vease/utils/external_stores";
import { mountWithPlugins } from "@vease_tests/utils";

// Requires the test file to vi.mock the external stores
function mockInfraStore(connected = true): void {
  vi.mocked(getInfraStore, { partial: true }).mockReturnValue({
    microservices_connected: connected,
    microservices_busy: false,
    microservices: [],
    register_microservice: vi.fn<ReturnType<typeof getInfraStore>["register_microservice"]>(),
    unregister_microservice: vi.fn<ReturnType<typeof getInfraStore>["unregister_microservice"]>(),
    create_connection: vi.fn<ReturnType<typeof getInfraStore>["create_connection"]>(),
  });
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
            name: "VMenu",
            props: ["modelValue"],
            emits: ["update:modelValue"],
            template: "<div><slot name='activator' :props='{}' /><slot /></div>",
          },
        },
      },
      attachTo: document.body,
    },
  );
}

export { mockInfraStore, mountTopBar };

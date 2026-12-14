// Third party imports
import { VLayout } from "vuetify/components";

// Local imports
import SideBar from "@vease/components/Layout/SideBar.vue";
import { mountWithPlugins } from "@vease_tests/utils";

function mountSideBar(): ReturnType<typeof mountWithPlugins> {
  return mountWithPlugins(
    {
      components: { SideBar, VLayout },
      template: "<v-layout><SideBar /></v-layout>",
    },
    {
      global: {
        stubs: {
          VTooltip: {
            template: "<div><slot name='activator' :props='{}' /></div>",
          },
        },
      },
      attachTo: document.body,
    },
  );
}

export { mountSideBar };

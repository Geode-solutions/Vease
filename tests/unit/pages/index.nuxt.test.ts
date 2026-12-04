// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import IndexPage from "@vease/pages/index.vue";
import { Status } from "@ogw_front/utils/status";
import { useBackStore } from "@ogw_front/stores/back";
import { useInfraStore } from "@ogw_front/stores/infra";

vi.setConfig({ testTimeout: 10_000 });

// Imported in the factory: the hoisted mock runs before the imports of this file
vi.mock(import("@ogw_front/components/Viewers/ViewersLayout.vue"), async () => {
  const { VIEWERS_LAYOUT_STUB } = await import("@vease_tests/utils/app_shell_harness");
  // oxlint-disable-next-line no-unsafe-type-assertion -- the stub only shows where the page puts the viewers
  return { default: VIEWERS_LAYOUT_STUB as never };
});

// The attributes the app launcher sets on the page it renders
const pageAttributes = { class: "fill-height", style: "z-index: 1" };

describe("index page", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("shows the viewers once the microservices are connected", () => {
    const wrapper = mountWithPlugins(IndexPage, { attrs: pageAttributes });

    expect(wrapper.find("[data-testid='viewersLayoutStub']").exists()).toBe(true);
  });

  test("renders nothing while the microservices are not connected", () => {
    const infraStore = useInfraStore();
    const backStore = useBackStore();
    infraStore.register_microservice(backStore);
    backStore.$patch({ status: Status.NOT_CONNECTED });

    const wrapper = mountWithPlugins(IndexPage, { attrs: pageAttributes });

    expect(wrapper.find("[data-testid='viewersLayoutStub']").exists()).toBe(false);
  });
});

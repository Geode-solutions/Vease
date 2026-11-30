// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ref } from "vue";

// Local imports
import { HYBRID_RENDERING_VIEW_STUB, VIEWER_UI_STUB } from "@vease_tests/utils/app_shell_harness";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import IndexPage from "@vease/pages/index.vue";
import { Status } from "@ogw_front/utils/status";
import { useBackStore } from "@ogw_front/stores/back";
import { useInfraStore } from "@ogw_front/stores/infra";
import { useViewerContextMenu } from "@ogw_front/composables/viewer_context_menu";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/components/HybridRenderingView.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- the stub only renders the ui slot the page fills
  default: HYBRID_RENDERING_VIEW_STUB as never,
}));
vi.mock(import("@ogw_front/components/Viewer/Ui.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- the stub only declares the props the page passes
  default: VIEWER_UI_STUB as never,
}));
vi.mock(import("@ogw_front/composables/viewer_context_menu"), () => ({
  useViewerContextMenu: vi.fn<typeof useViewerContextMenu>(),
}));

const CONTAINER_WIDTH = 800;
const CONTAINER_HEIGHT = 600;
// The attributes the app launcher sets on the page it renders
const pageAttributes = { class: "fill-height", style: "z-index: 1" };

describe("index page", () => {
  const openViewerMenu = vi.fn<(event: MouseEvent) => Promise<void>>();

  beforeEach(() => {
    setupActivePinia();
    vi.mocked(useViewerContextMenu).mockReturnValue({
      containerWidth: ref(CONTAINER_WIDTH),
      containerHeight: ref(CONTAINER_HEIGHT),
      openTreeMenu: vi.fn<() => Promise<void>>(),
      openViewerMenu,
    });
  });

  test("renders the viewer UI once the microservices are connected", () => {
    const wrapper = mountWithPlugins(IndexPage, { attrs: pageAttributes });
    const viewerUI = wrapper.findComponent({ name: "ViewerUIStub" });

    expect(viewerUI.exists()).toBe(true);
    expect(viewerUI.props()).toStrictEqual({
      displayMenu: false,
      containerWidth: CONTAINER_WIDTH,
      containerHeight: CONTAINER_HEIGHT,
    });
  });

  test("renders nothing while the microservices are not connected", () => {
    const infraStore = useInfraStore();
    const backStore = useBackStore();
    infraStore.register_microservice(backStore);
    backStore.$patch({ status: Status.NOT_CONNECTED });

    const wrapper = mountWithPlugins(IndexPage, { attrs: pageAttributes });

    expect(wrapper.find("[data-testid='hybridRenderingViewStub']").exists()).toBe(false);
  });

  test("opens the viewer menu on a right click", async () => {
    const wrapper = mountWithPlugins(IndexPage, { attrs: pageAttributes });

    await wrapper.find("[data-testid='hybridRenderingViewStub']").trigger("contextmenu");

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(openViewerMenu).toHaveBeenCalledOnce();
  });
});

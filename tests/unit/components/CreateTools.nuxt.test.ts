import { beforeEach, describe, expect, test, vi } from "vitest";
import { markRaw, nextTick } from "vue";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import CreateTools from "@vease/components/CreateTools.vue";
import type GlassCardComponent from "@ogw_front/components/GlassCard.vue";
import { toolFeature } from "@vease/utils/app_features";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

vi.setConfig({ testTimeout: 10_000 });

const { glassCardStub } = vi.hoisted(() => ({
  glassCardStub: {
    name: "GlassCard",
    props: ["variant", "padding", "escapeFunction"],
    template: "<div class='glass-card-stub' @click='$emit(\"click\")'><slot /></div>",
  },
}));

vi.mock(import("@ogw_front/components/GlassCard.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- simplified component stub cast to the real component's module type, established repo pattern.
  default: glassCardStub as unknown as typeof GlassCardComponent,
}));

const TOOL_ID_ONE = "tool-alpha";
const TOOL_TITLE_ONE = "Alpha Tool";
const TOOL_DESC_ONE = "Description for alpha tool";
const DUMMY_COMPONENT_NAME = "DummyToolComponent";
const OPENING_TOOL_ID = "tool-opening";
const OPENED_DATA_ID = "problem-data";

function registerOpeningTool(): void {
  const userInterfaceStore = useUserInterfaceStore();
  userInterfaceStore.toolsDefinitions.push({
    id: OPENING_TOOL_ID,
    title: "Opening Tool",
    opens: ["PhysicalProblem"],
    component: markRaw({
      name: "OpeningToolComponent",
      props: ["dataId"],
      template: "<div class='opening-tool-stub'>{{ dataId ?? 'new' }}</div>",
    }),
  });
}

describe("the CreateTools component", () => {
  beforeEach(() => {
    localStorage.clear();
    setupActivePinia();
    const userInterfaceStore = useUserInterfaceStore();
    userInterfaceStore.toolsDefinitions = [
      {
        id: TOOL_ID_ONE,
        title: TOOL_TITLE_ONE,
        description: TOOL_DESC_ONE,
        iconType: "icon",
        iconSource: "ph-pencil-simple",
        // Raw like the tools registered by the app (plugins/tools.client.ts): a reactive component makes Vue warn
        component: markRaw({
          name: DUMMY_COMPONENT_NAME,
          template:
            "<div class='tool-component-stub'><button class='created-btn' @click='$emit(\"created\")'>Create</button><button class='close-btn' @click='$emit(\"close\")'>Close</button></div>",
        }),
      },
    ];
    userInterfaceStore.showCreateTools = true;
  });

  test("renders the list of active tools when no tool is selected", () => {
    const wrapper = mountWithPlugins(CreateTools);

    expect(wrapper.text()).toContain("Create New Object");
    expect(wrapper.text()).toContain("Choose a drawing tool to get started.");
    expect(wrapper.text()).toContain(TOOL_TITLE_ONE);
    expect(wrapper.text()).toContain(TOOL_DESC_ONE);
  });

  test("selects a tool card and displays its component", async () => {
    const wrapper = mountWithPlugins(CreateTools);

    const card = wrapper.find(`[data-testid="createToolCard-${TOOL_ID_ONE}"]`);
    await card.trigger("click");

    expect(wrapper.find(".tool-component-stub").exists()).toBe(true);
  });

  test("returns to tool selection list when back button is clicked", async () => {
    const wrapper = mountWithPlugins(CreateTools);

    const card = wrapper.find(`[data-testid="createToolCard-${TOOL_ID_ONE}"]`);
    await card.trigger("click");

    expect(wrapper.find(".tool-component-stub").exists()).toBe(true);

    const backBtn = wrapper.find(".back-btn button");
    await backBtn.trigger("click");

    expect(wrapper.find(".tool-component-stub").exists()).toBe(false);
    expect(wrapper.text()).toContain("Create New Object");
  });

  test("hides creation view and calls setShowCreateTools when tool emits created", async () => {
    const userInterfaceStore = useUserInterfaceStore();
    const setShowCreateToolsSpy = vi.spyOn(userInterfaceStore, "setShowCreateTools");

    const wrapper = mountWithPlugins(CreateTools);

    const card = wrapper.find(`[data-testid="createToolCard-${TOOL_ID_ONE}"]`);
    await card.trigger("click");

    const createdBtn = wrapper.find(".created-btn");
    await createdBtn.trigger("click");

    expect(setShowCreateToolsSpy).toHaveBeenCalledWith(false);
  });

  test("displays alert message when selected tool component is missing", async () => {
    const userInterfaceStore = useUserInterfaceStore();
    // ActiveTools is derived from toolsDefinitions, so to exercise the
    // "component missing" fallback the tool must still be listed but have
    // No registered component.
    userInterfaceStore.toolsDefinitions = [
      {
        id: TOOL_ID_ONE,
        title: TOOL_TITLE_ONE,
        description: TOOL_DESC_ONE,
        iconType: "icon",
        iconSource: "ph-pencil-simple",
        component: undefined,
      },
    ];

    const wrapper = mountWithPlugins(CreateTools);

    const card = wrapper.find(`[data-testid="createToolCard-${TOOL_ID_ONE}"]`);
    await card.trigger("click");

    expect(wrapper.text()).toContain(`Component not found for **${TOOL_ID_ONE}**`);
  });

  test("opens a data of the object tree in the tool that opens its type", async () => {
    registerOpeningTool();
    const userInterfaceStore = useUserInterfaceStore();
    userInterfaceStore.showCreateTools = false;
    const wrapper = mountWithPlugins(CreateTools);

    const opened = userInterfaceStore.openObject({
      id: OPENED_DATA_ID,
      geode_object_type: "PhysicalProblem",
    });
    await nextTick();

    expect(opened).toBe(true);
    expect(userInterfaceStore.showCreateTools).toBe(true);
    expect(wrapper.find(".opening-tool-stub").text()).toBe(OPENED_DATA_ID);
  });

  test("a tool chosen in the list starts without a data", async () => {
    registerOpeningTool();
    const userInterfaceStore = useUserInterfaceStore();
    const wrapper = mountWithPlugins(CreateTools);
    userInterfaceStore.openObject({ id: OPENED_DATA_ID, geode_object_type: "PhysicalProblem" });
    await nextTick();

    await wrapper.find(".back-btn button").trigger("click");
    await wrapper.find(`[data-testid="createToolCard-${OPENING_TOOL_ID}"]`).trigger("click");

    expect(userInterfaceStore.openedObject).toBeUndefined();
    expect(wrapper.find(".opening-tool-stub").text()).toBe("new");
  });

  test("closing the tools forgets the opened data", async () => {
    registerOpeningTool();
    const userInterfaceStore = useUserInterfaceStore();
    mountWithPlugins(CreateTools);
    userInterfaceStore.openObject({ id: OPENED_DATA_ID, geode_object_type: "PhysicalProblem" });
    await nextTick();

    userInterfaceStore.setShowCreateTools(false);
    await nextTick();

    expect(userInterfaceStore.openedObject).toBeUndefined();
  });

  test("a data no active tool opens is not opened", () => {
    registerOpeningTool();
    const userInterfaceStore = useUserInterfaceStore();

    expect(userInterfaceStore.openObject({ id: OPENED_DATA_ID, geode_object_type: "BRep" })).toBe(
      false,
    );
    expect(userInterfaceStore.openObject({ geode_object_type: "PhysicalProblem" })).toBe(false);
    expect(userInterfaceStore.openedObject).toBeUndefined();
  });

  test("an opened tool is viewed, and explained by its info button", async () => {
    const featuresStore = useFeaturesStore();
    const { toolsDefinitions } = useUserInterfaceStore();
    featuresStore.register(toolsDefinitions.map((tool) => toolFeature(tool)));
    const wrapper = mountWithPlugins(CreateTools);

    expect(featuresStore.hasDot("create")).toBe(true);
    expect(wrapper.find("[data-testid='featureInfoButton']").exists()).toBe(false);

    await wrapper.find(`[data-testid="createToolCard-${TOOL_ID_ONE}"]`).trigger("click");

    expect(featuresStore.hasDot("create")).toBe(false);
    expect(wrapper.find("[data-testid='featureInfoButton']").exists()).toBe(true);
  });
});

import { beforeEach, describe, expect, test, vi } from "vitest";
import SideBar from "@vease/components/Layout/SideBar.vue";
import { mockAuthComposable } from "@vease_tests/utils/auth_composable_mock";
import { mountSideBar } from "@vease_tests/utils/side_bar_harness";
import { navigateTo } from "#app/composables/router";
import { setupActivePinia } from "@vease_tests/utils";
import { useActivityStore } from "@ogw_front/stores/activity";
import type { useAuth } from "@vease/composables/auth";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

vi.setConfig({ testTimeout: 10_000 });

const FIRST_INDEX = 0;
const SECOND_INDEX = 1;
const CHAT_BUTTON_INDEX = 3;

vi.mock(import("#app/composables/router"), async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, navigateTo: vi.fn<typeof navigateTo>() };
});

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

describe("sidebar component", () => {
  beforeEach(() => {
    setupActivePinia();
    mockAuthComposable(false);
  });

  test("renders top navigation buttons", () => {
    const wrapper = mountSideBar();

    expect(wrapper.find("[data-testid='viewerNavButton']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='dataManagerNavButton']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='extensionsNavButton']").exists()).toBe(true);
  });

  test("navigates on top button clicks", async () => {
    const wrapper = mountSideBar();
    const sideBar = wrapper.findComponent(SideBar);

    const viewerBtn = sideBar.findComponent("[data-testid='viewerNavButton']");
    await viewerBtn.trigger("click");

    expect(navigateTo).toHaveBeenCalledWith("/");

    const dataManagerBtn = sideBar.findComponent("[data-testid='dataManagerNavButton']");
    await dataManagerBtn.trigger("click");

    expect(navigateTo).toHaveBeenCalledWith("/data_manager");

    const extensionsBtn = sideBar.findComponent("[data-testid='extensionsNavButton']");
    await extensionsBtn.trigger("click");

    expect(navigateTo).toHaveBeenCalledWith("/extensions");
  });

  test("toggles chat pip on chat button click", async () => {
    const wrapper = mountSideBar();
    const userInterfaceStore = useUserInterfaceStore();
    const spySetShowChatPiP = vi.spyOn(userInterfaceStore, "setShowChatPiP");

    const buttons = wrapper.findAll("button");
    const chatBtn = buttons[CHAT_BUTTON_INDEX];

    expect(chatBtn).toBeDefined();

    await chatBtn?.trigger("click");

    expect(spySetShowChatPiP).toHaveBeenCalledWith(true);
  });

  test("toggles the activity pip on activity button click", async () => {
    const wrapper = mountSideBar();
    const userInterfaceStore = useUserInterfaceStore();

    await wrapper.find("[data-testid='activityNavButton']").trigger("click");

    expect(userInterfaceStore.showActivityPiP).toBe(true);

    await wrapper.find("[data-testid='activityNavButton']").trigger("click");

    expect(userInterfaceStore.showActivityPiP).toBe(false);
  });

  test("the activity button shows the unseen errors", async () => {
    const wrapper = mountSideBar();
    const activityStore = useActivityStore();

    const hiddenBadge = wrapper.find("[data-testid='activityNavButtonBadge'] .v-badge__badge");

    expect(hiddenBadge.isVisible()).toBe(false);

    activityStore.log({
      source: "back",
      kind: "http",
      route: "test",
      status: "error",
      error: "Boom",
    });
    await wrapper.vm.$nextTick();

    const badge = wrapper.find("[data-testid='activityNavButtonBadge'] .v-badge__badge");

    expect(badge.isVisible()).toBe(true);
    expect(badge.text()).toBe("1");
  });

  test("displays account title when authenticated", () => {
    mockAuthComposable(true);
    const wrapper = mountSideBar();

    expect(wrapper.html()).toContain("ph-user");
  });

  test("displays login title when not authenticated", () => {
    mockAuthComposable(false);
    const wrapper = mountSideBar();

    expect(wrapper.html()).toContain("ph-key");
  });

  test("reorders top pages when drag and drop events occur", async () => {
    const wrapper = mountSideBar();

    const buttons = wrapper.findAll(".icon-style");
    const firstBtn = buttons[FIRST_INDEX];
    const secondBtn = buttons[SECOND_INDEX];

    expect(firstBtn).toBeDefined();
    expect(secondBtn).toBeDefined();

    const dragStartEvent = new Event("dragstart", { bubbles: true });
    Object.assign(dragStartEvent, {
      dataTransfer: { setData: vi.fn<(type: string, val: string) => void>() },
    });
    firstBtn?.element.dispatchEvent(dragStartEvent);

    const dropEvent = new Event("drop", { bubbles: true });
    secondBtn?.element.dispatchEvent(dropEvent);
    await wrapper.vm.$nextTick();
    const [first] = wrapper.findAll(".icon-style");

    expect(first?.attributes("data-testid")).toBe("dataManagerNavButton");
    // The search clicks the button of its feature
    expect(useFeaturesStore().buttonOf("sideBar.dataManager")).toBe(first?.element);
  });

  test("the button of an open panel is pressed", async () => {
    const wrapper = mountSideBar();
    const chatButton = wrapper.get("[data-testid='chatNavButton']");

    expect(chatButton.attributes("aria-pressed")).toBe("false");

    await chatButton.trigger("click");

    expect(chatButton.attributes("aria-pressed")).toBe("true");
    expect(
      wrapper.get("[data-testid='infosNavButton']").attributes("aria-pressed"),
    ).toBeUndefined();
  });
});

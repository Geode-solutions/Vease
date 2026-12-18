import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockAuth, mockChat } from "@vease_tests/utils/chat_pip_harness";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import ChatPiP from "@vease/components/chat/ChatPiP.vue";
import type ResizablePiP from "@vease/components/Layout/ResizablePiP.vue";
import type { useAuth } from "@vease/composables/auth";
import type { useVeaseChat } from "@vease/composables/chat";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/components/Layout/ResizablePiP.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of ResizablePiP this suite touches; defineComponent() can't be used here as it would reference the "vue" import from inside the hoisted vi.mock factory, which breaks at runtime
  default: {
    name: "ResizablePiP",
    props: [
      "storageKey",
      "escapeFunction",
      "defaultWidth",
      "defaultHeight",
      "minWidth",
      "minHeight",
    ],
    template: "<div class='resizable-pip-stub'><slot name='handle' /><slot /></div>",
  } as unknown as typeof ResizablePiP,
}));

vi.mock(import("@vease/composables/chat"), () => ({
  useVeaseChat: vi.fn<typeof useVeaseChat>(),
}));

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

describe("the ChatPiP entitlement states", () => {
  beforeEach(() => {
    setupActivePinia();
    vi.clearAllMocks();
    mockAuth(true);
  });

  test("tells an account that is not entitled that the AI chat is not available", () => {
    mockChat({ notEntitled: true });

    const wrapper = mountWithPlugins(ChatPiP);

    expect(wrapper.find('[data-testid="chatNotEntitled"]').text()).toContain(
      "AI chat is not available for this account",
    );
    expect(wrapper.text()).not.toContain("User prompt");
    expect(wrapper.find("form").exists()).toBe(false);
  });

  test("shows a loading state instead of the chat input while the entitlement is checked", () => {
    mockChat({ isCheckingEntitlement: true });

    const wrapper = mountWithPlugins(ChatPiP);

    expect(wrapper.find('[data-testid="chatCheckingEntitlement"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="chatNotEntitled"]').exists()).toBe(false);
    expect(wrapper.find("form").exists()).toBe(false);
  });

  test("asks a signed out user to sign in rather than telling about the entitlement", () => {
    mockAuth(false);
    mockChat({ notEntitled: true });

    const wrapper = mountWithPlugins(ChatPiP);

    expect(wrapper.find('[data-testid="chatSignInRequired"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="chatNotEntitled"]').exists()).toBe(false);
  });

  test("asks to accept the terms of use before the chat", () => {
    mockAuth(true, "required");
    mockChat();

    const wrapper = mountWithPlugins(ChatPiP);

    expect(wrapper.find('[data-testid="chatTermsRequired"]').exists()).toBe(true);
    expect(wrapper.find("form").exists()).toBe(false);
  });

  test("opens the chat to an entitled account, with a single AI", () => {
    mockChat();

    const wrapper = mountWithPlugins(ChatPiP);

    expect(wrapper.find('[data-testid="chatNotEntitled"]').exists()).toBe(false);
    expect(wrapper.find("form input").attributes("placeholder")).toBe("Ask the AI...");
    expect(wrapper.text()).not.toContain("Local");
  });

  test("shows a plain pending answer", () => {
    mockChat({ status: "submitted" });

    const wrapper = mountWithPlugins(ChatPiP);

    expect(wrapper.find('[data-testid="chatPendingAnswer"]').text()).toContain("Thinking");
  });
});

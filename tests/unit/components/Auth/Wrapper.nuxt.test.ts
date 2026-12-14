import { beforeEach, describe, expect, test, vi } from "vitest";
import { computed, defineComponent, ref } from "vue";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import type { User } from "firebase/auth";
import { useAuth } from "@vease/composables/auth";
import { useTerms } from "@vease/composables/terms";

import Wrapper from "@vease/components/Auth/Wrapper.vue";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/composables/terms"), () => ({
  useTerms: vi.fn<typeof useTerms>(),
}));

vi.mock(import("@vease/components/Auth/Terms.vue"), () => ({
  default: defineComponent({
    name: "AuthTermsStub",
    template: "<div class='auth-terms-stub' />",
  }),
}));

vi.mock(import("@vease/components/Auth/Login.vue"), () => ({
  default: defineComponent({
    name: "AuthLoginStub",
    template: "<div class='auth-login-stub' />",
  }),
}));

vi.mock(import("@vease/components/Auth/Account.vue"), () => ({
  default: defineComponent({
    name: "AuthAccountStub",
    props: ["showLoadButton"],
    emits: ["loadApp"],
    template: "<div class='auth-account-stub' @click=\"$emit('loadApp')\" />",
  }),
}));

describe("wrapper component", () => {
  const isAuthenticatedRef = ref(false);
  const termsStatus = ref<ReturnType<typeof useTerms>["termsStatus"]["value"]>("accepted");

  beforeEach(() => {
    setupActivePinia();
    isAuthenticatedRef.value = false;
    termsStatus.value = "accepted";
    vi.mocked(useTerms, { partial: true }).mockReturnValue({ termsStatus });

    vi.mocked(useAuth, { partial: true, deep: true }).mockReturnValue({
      isUserAuthenticated: computed(() => isAuthenticatedRef.value),
      user: ref<User | undefined>(undefined),
      logout: vi.fn<() => Promise<void>>(),
      autoLogin: vi.fn<() => Promise<void>>(),
      register: vi.fn<() => Promise<never>>(),
      login: vi.fn<() => Promise<never>>(),
      deleteAccount: vi.fn<() => Promise<void>>(),
      resetPassword: vi.fn<() => Promise<unknown>>(),
    });
  });

  test("renders login component when user is not authenticated", () => {
    isAuthenticatedRef.value = false;
    const wrapper = mountWithPlugins(Wrapper, {
      attachTo: document.body,
    });

    expect(wrapper.findComponent({ name: "AuthLoginStub" }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: "AuthAccountStub" }).exists()).toBe(false);
  });

  test("renders account component when user is authenticated", () => {
    isAuthenticatedRef.value = true;
    const wrapper = mountWithPlugins(Wrapper, {
      attachTo: document.body,
    });

    expect(wrapper.findComponent({ name: "AuthAccountStub" }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: "AuthLoginStub" }).exists()).toBe(false);
  });

  test("passes the load button on to the account, and its loadApp event back", async () => {
    isAuthenticatedRef.value = true;
    const wrapper = mountWithPlugins(Wrapper, {
      attachTo: document.body,
      props: { showLoadButton: true },
    });
    const account = wrapper.findComponent({ name: "AuthAccountStub" });

    expect(account.props("showLoadButton")).toBe(true);

    await account.trigger("click");

    expect(wrapper.emitted("loadApp")).toHaveLength(1);
  });

  test("renders the terms when the user did not accept them", () => {
    isAuthenticatedRef.value = true;
    termsStatus.value = "required";
    const wrapper = mountWithPlugins(Wrapper, {
      attachTo: document.body,
    });

    expect(wrapper.findComponent({ name: "AuthTermsStub" }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: "AuthAccountStub" }).exists()).toBe(false);
  });
});

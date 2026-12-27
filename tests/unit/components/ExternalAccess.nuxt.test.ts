import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import ExternalAccess from "@vease/components/ExternalAccess.vue";
import { accessSnippets } from "@vease/utils/external_access";
import { appMode } from "@ogw_shared/app_mode";
import { flushPromises } from "@vue/test-utils";
import { startInstance } from "@vease_tests/utils/instance_token_modes";
import { useInfraStore } from "@ogw_front/stores/infra";

vi.setConfig({ testTimeout: 10_000 });

const TOKEN = "secret-token";
const MASKED_TOKEN = "••••••••";
const SERVER_URL = "https://abc.a.run.app/server";
const SNIPPETS = accessSnippets(SERVER_URL, TOKEN);
const HINT = "Already added for another instance? Run claude mcp remove vease-cloud first.";

let wrapper: ReturnType<typeof mountWithPlugins> | undefined = undefined;

function mountCard(): ReturnType<typeof mountWithPlugins> {
  wrapper = mountWithPlugins(ExternalAccess, { attachTo: document.body });
  return wrapper;
}

function mountCloudCard(): ReturnType<typeof mountWithPlugins> {
  startInstance(appMode.CLOUD, TOKEN);
  useInfraStore().set_domain_name("abc.a.run.app");
  return mountCard();
}

describe("the external access card", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  test.each([appMode.BROWSER, appMode.DESKTOP])("is absent in %s mode", (mode) => {
    startInstance(mode, TOKEN);

    expect(mountCard().find("[data-testid='externalAccess']").exists()).toBe(false);
  });

  test("is absent until the token is known", () => {
    useInfraStore().app_mode = appMode.CLOUD;

    expect(mountCard().find("[data-testid='externalAccess']").exists()).toBe(false);
  });

  test("tells what the token gives access to", () => {
    const text = mountCloudCard().find("[data-testid='externalAccess']").text();

    expect(text).toContain("Connect a script or an agent");
    expect(text).toContain(
      "This token gives full access to this Vease until it is closed: treat it like a password.",
    );
    expect(text).toContain(SERVER_URL);
  });

  test.each(SNIPPETS)("shows only the $title snippet in its tab", async ({ id, hint }) => {
    const card = mountCloudCard();
    await card.find(`[data-testid='accessTab-${id}']`).trigger("click");

    const shown = card.findAll("[data-testid='accessSnippet']");
    const maskedSnippet = accessSnippets(SERVER_URL, MASKED_TOKEN).find(
      (snippet) => snippet.id === id,
    );

    expect(shown.map((snippet) => snippet.element.textContent)).toStrictEqual([
      maskedSnippet?.text,
    ]);
    expect(card.text().includes(HINT)).toBe(hint !== undefined);
    expect(document.documentElement.outerHTML).not.toContain(TOKEN);
  });

  test("never renders the token, in a text or an attribute", async () => {
    const card = mountCloudCard();
    await card.find("[data-testid='accessCopyToken']").trigger("mouseenter");
    await vi.waitFor(() => {
      expect(document.body.textContent).toContain("Copy token");
    });

    expect(card.text()).toContain(MASKED_TOKEN);
    expect(document.documentElement.outerHTML).not.toContain(TOKEN);
  });

  test.each([
    { testId: "accessCopyUrl", label: "Copy URL", text: SERVER_URL },
    { testId: "accessCopyToken", label: "Copy token", text: TOKEN },
  ])("$label copies the real one", async ({ testId, label, text }) => {
    const writeText = vi.fn<(copied: string) => Promise<void>>().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const button = mountCloudCard().find(`[data-testid='${testId}']`);
    // The clipboard permission is asked when the button is mounted
    await flushPromises();
    await button.trigger("click");

    expect(button.attributes("aria-label")).toBe(label);
    expect(writeText).toHaveBeenCalledWith(text);
  });

  test.each(SNIPPETS)("copies the $title snippet with the real token", async ({ id, text }) => {
    const writeText = vi.fn<(copied: string) => Promise<void>>().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const card = mountCloudCard();
    await card.find(`[data-testid='accessTab-${id}']`).trigger("click");
    await flushPromises();
    await card.find("[data-testid='accessCopySnippet']").trigger("click");

    expect(writeText).toHaveBeenCalledWith(text);
  });
});

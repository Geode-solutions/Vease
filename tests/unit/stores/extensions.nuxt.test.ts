import {
  NOTES_CONTEXT,
  NOTES_EXTENSION,
  createTestHost,
  serveExtensionBlob,
  sharedModuleIds,
} from "@vease_tests/utils/extension_host_harness";
import { afterEach, describe, expect, test, vi } from "vitest";
import { useAppStore } from "@ogw_front/stores/app";
import { useExtensionsStore } from "@vease/stores/extensions";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/utils/extension"), async (importOriginal) => ({
  ...(await importOriginal()),
  killExtension: vi.fn<() => Promise<unknown>>().mockResolvedValue({}),
}));

describe("the extensions store", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("is the app store", () => {
    createTestHost();

    expect(useExtensionsStore()).toStrictEqual(useAppStore());
  });

  test("loads an extension whose stores are in a pinia of its own", async () => {
    const { host, hostPinia } = createTestHost();
    const appStore = useExtensionsStore();
    appStore.setExtensionHost(host);
    const modulesBefore = sharedModuleIds();

    await appStore.loadExtension(serveExtensionBlob(NOTES_EXTENSION), NOTES_CONTEXT);

    expect(appStore.extensionOwners()).toHaveProperty([NOTES_CONTEXT.id, "notes"]);
    expect(Object.keys(hostPinia.state.value)).not.toContain("notes");
    expect(sharedModuleIds()).toHaveLength(modulesBefore.length + 1);
  });

  test("leaves nothing of an extension once it is unloaded", async () => {
    const { host, hostPinia } = createTestHost();
    const appStore = useExtensionsStore();
    appStore.setExtensionHost(host);
    const modulesBefore = sharedModuleIds();
    await appStore.loadExtension(serveExtensionBlob(NOTES_EXTENSION), NOTES_CONTEXT);

    await appStore.unloadExtension(NOTES_CONTEXT.id);

    expect(appStore.getExtension(NOTES_CONTEXT.id)).toBeUndefined();
    expect(appStore.extensionOwners()).not.toHaveProperty(NOTES_CONTEXT.id);
    expect(sharedModuleIds()).toStrictEqual(modulesBefore);
    expect(Object.keys(hostPinia.state.value)).not.toContain("notes");
  });
});

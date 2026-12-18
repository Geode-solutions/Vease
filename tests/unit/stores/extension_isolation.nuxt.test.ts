// Third party imports
import { afterEach, describe, expect, test, vi } from "vitest";
import { Dexie } from "dexie";

// Local imports
import { ITEM, MODELING, OTHER } from "@vease_tests/utils/extension_api_harness";
import { loadTwoDataExtensions, veaseRows } from "@vease_tests/utils/extension_isolation_harness";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/utils/extension"), async (importOriginal) => ({
  ...(await importOriginal()),
  killExtension: vi.fn<() => Promise<unknown>>().mockResolvedValue({}),
}));

// The extensions name their store and their table "data", as Vease does
describe("the pinia and the database of the loaded extensions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("are shared neither with Vease nor with another extension", async () => {
    const { appStore, hostPinia, modelingHeld, otherHeld } = await loadTwoDataExtensions();

    await expect(modelingHeld()).resolves.toStrictEqual({
      state: ["modeling"],
      rows: ["modeling"],
    });
    await expect(otherHeld()).resolves.toStrictEqual({ state: ["other"], rows: ["other"] });
    expect(hostPinia.state.value).toHaveProperty("data");
    expect(hostPinia.state.value).not.toHaveProperty("data.owners");
    await expect(veaseRows()).resolves.toStrictEqual([ITEM.data_id]);

    await appStore.unloadExtension(MODELING.id);
    await appStore.unloadExtension(OTHER.id);
  });

  test("are removed with their extension, without touching the others", async () => {
    const { appStore, otherHeld } = await loadTwoDataExtensions();

    await appStore.unloadExtension(MODELING.id);

    await expect(Dexie.exists("extension_modeling")).resolves.toBe(false);
    await expect(otherHeld()).resolves.toStrictEqual({ state: ["other"], rows: ["other"] });
    await expect(veaseRows()).resolves.toStrictEqual([ITEM.data_id]);

    await appStore.unloadExtension(OTHER.id);
  });
});

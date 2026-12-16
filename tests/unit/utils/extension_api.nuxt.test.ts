import { beforeEach, describe, expect, test, vi } from "vitest";
import { harmonizeCrs, importItem } from "@ogw_front/utils/import_workflow";
import { Database } from "@geode/opengeodeweb-front/internal/database/database.js";
import { VeaseExtensionAPI } from "@vease/utils/extension_api";
import { getInfraStore } from "@vease/utils/external_stores";
import { setupActivePinia } from "@vease_tests/utils";
import { useAppStore } from "@ogw_front/stores/app";
import { useCrsStore } from "@ogw_front/stores/crs";
import { useDataStore } from "@ogw_front/stores/data";
import { useHybridViewerStore } from "@ogw_front/stores/hybrid_viewer";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/utils/external_stores"), () => ({
  getInfraStore: vi.fn<typeof getInfraStore>(),
}));

vi.mock(import("@ogw_front/utils/import_workflow"), () => ({
  importItem: vi.fn<typeof importItem>().mockResolvedValue("new-item-id"),
  harmonizeCrs: vi.fn<typeof harmonizeCrs>().mockResolvedValue(undefined),
}));

vi.mock(import("@ogw_front/stores/crs"), () => ({ useCrsStore: vi.fn<typeof useCrsStore>() }));
vi.mock(import("@ogw_front/stores/data"), () => ({ useDataStore: vi.fn<typeof useDataStore>() }));
vi.mock(import("@ogw_front/stores/app"), () => ({ useAppStore: vi.fn<typeof useAppStore>() }));
vi.mock(import("@ogw_front/stores/hybrid_viewer"), () => ({
  useHybridViewerStore: vi.fn<typeof useHybridViewerStore>(),
}));

describe("the VeaseExtensionAPI object", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  describe("registerTool", () => {
    test("registers a valid tool against the UI store", () => {
      const userInterfaceStore = useUserInterfaceStore();
      VeaseExtensionAPI.registerTool("ext-1", { id: "tool-1", component: {} });

      expect(userInterfaceStore.toolsDefinitions).toHaveLength(1);
      expect(userInterfaceStore.toolsDefinitions[0]).toStrictEqual(
        expect.objectContaining({ id: "tool-1", extensionPath: "ext-1" }),
      );
    });

    test("throws when the tool definition has no id", () => {
      expect(() => {
        VeaseExtensionAPI.registerTool("ext-1", { id: "", component: {} });
      }).toThrow("Tool definition must have an id");
    });

    test("throws when the tool definition has no component", () => {
      expect(() => {
        VeaseExtensionAPI.registerTool("ext-1", {
          id: "tool-1",
          component: undefined,
        });
      }).toThrow("Tool definition must have a component");
    });
  });

  describe("unregisterTool / unregisterToolsByExtension", () => {
    test("delegate to the UI store", () => {
      const userInterfaceStore = useUserInterfaceStore();
      userInterfaceStore.registerToolComponent({ id: "tool-1", component: {} }, "ext-1");
      userInterfaceStore.registerToolComponent({ id: "tool-2", component: {} }, "ext-1");

      VeaseExtensionAPI.unregisterTool("tool-1");

      expect(userInterfaceStore.toolsDefinitions.map((tool) => tool.id)).toStrictEqual(["tool-2"]);

      VeaseExtensionAPI.unregisterToolsByExtension("ext-1");

      expect(userInterfaceStore.toolsDefinitions).toHaveLength(0);
    });
  });

  describe("getSchemas", () => {
    test("exposes the opengeodeweb_back and vease_back schemas", () => {
      const schemas = VeaseExtensionAPI.getSchemas();

      expect(schemas.opengeodeweb_back).toBeDefined();
      expect(schemas.vease_back).toBeDefined();
    });
  });

  describe("the importItem() method", () => {
    test("imports the item, then harmonizes it with the project crs", async () => {
      const projectCrs = { authority: "EPSG", code: "2154", name: "RGF93 v1 / Lambert-93" };
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
      vi.mocked(useCrsStore).mockReturnValue({ projectCrs } as unknown as ReturnType<
        typeof useCrsStore
      >);
      const item = { id: "item-1" };
      const id = await VeaseExtensionAPI.importItem(item);

      expect(importItem).toHaveBeenCalledWith(item);
      expect(id).toBe("new-item-id");
      expect(harmonizeCrs).toHaveBeenCalledExactlyOnceWith(["new-item-id"], projectCrs);
    });
  });

  describe("the importItems() method", () => {
    const projectCrs = { authority: "EPSG", code: "2154", name: "RGF93 v1 / Lambert-93" };

    beforeEach(() => {
      vi.mocked(harmonizeCrs).mockClear();
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
      vi.mocked(useCrsStore).mockReturnValue({ projectCrs } as unknown as ReturnType<
        typeof useCrsStore
      >);
    });

    test("imports the items, then harmonizes them together", async () => {
      vi.mocked(importItem).mockResolvedValueOnce("a").mockResolvedValueOnce("b");

      const ids = await VeaseExtensionAPI.importItems([{ id: "a" }, { id: "b" }]);

      expect(ids).toStrictEqual(["a", "b"]);
      expect(harmonizeCrs).toHaveBeenCalledExactlyOnceWith(["a", "b"], projectCrs);
    });

    test("harmonizes what was imported when an item fails", async () => {
      vi.mocked(importItem)
        .mockRejectedValueOnce(new Error("cannot import"))
        .mockResolvedValueOnce("b");

      await expect(VeaseExtensionAPI.importItems([{ id: "a" }, { id: "b" }])).rejects.toThrow(
        "cannot import",
      );

      expect(harmonizeCrs).toHaveBeenCalledExactlyOnceWith(["b"], projectCrs);
    });
  });

  describe("registerStore", () => {
    test("registers the store against the app store", () => {
      const registerStoreMock = vi.fn<(store: unknown) => void>();
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
      vi.mocked(useAppStore).mockReturnValue({
        registerStore: registerStoreMock,
      } as unknown as ReturnType<typeof useAppStore>);

      const store = { $id: "custom-store" };
      VeaseExtensionAPI.registerStore(store);

      expect(registerStoreMock).toHaveBeenCalledWith(store);
    });
  });

  describe("unregisterStore", () => {
    test("unregisters the store from the app store", () => {
      const unregisterStoreMock = vi.fn<(storeId: string) => void>();
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
      vi.mocked(useAppStore).mockReturnValue({
        unregisterStore: unregisterStoreMock,
      } as unknown as ReturnType<typeof useAppStore>);

      VeaseExtensionAPI.unregisterStore("custom-store");

      expect(unregisterStoreMock).toHaveBeenCalledWith("custom-store");
    });
  });

  describe("store accessors", () => {
    test("returns the real UI store via userInterfaceStore", () => {
      expect(VeaseExtensionAPI.userInterfaceStore).toBe(useUserInterfaceStore());
    });

    test("delegates DataBaseStore to useDataStore", () => {
      const sentinel = { addItem: vi.fn<(item: unknown) => void>() };
      vi.mocked(useDataStore).mockReturnValue(
        // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
        sentinel as unknown as ReturnType<typeof useDataStore>,
      );

      expect(VeaseExtensionAPI.DataBaseStore).toBe(sentinel);
    });

    test("delegates HybridViewerStore to useHybridViewerStore", () => {
      const sentinel = { remoteRender: vi.fn<() => Promise<void>>() };
      vi.mocked(useHybridViewerStore).mockReturnValue(
        // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
        sentinel as unknown as ReturnType<typeof useHybridViewerStore>,
      );

      expect(VeaseExtensionAPI.HybridViewerStore).toBe(sentinel);
    });

    test("delegates AppStore to useAppStore", () => {
      const sentinel = { registerStore: vi.fn<(store: unknown) => void>() };
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
      vi.mocked(useAppStore).mockReturnValue(sentinel as unknown as ReturnType<typeof useAppStore>);

      expect(VeaseExtensionAPI.AppStore).toBe(sentinel);
    });

    test("exposes the shared Database class", () => {
      expect(VeaseExtensionAPI.Database).toBe(Database);
    });
  });

  describe("microservice registration", () => {
    test("register_microservice registers then connects", async () => {
      const registerMicroserviceMock = vi.fn<(store: unknown) => void>();
      const createConnectionMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
      vi.mocked(getInfraStore).mockReturnValue({
        register_microservice: registerMicroserviceMock,
        create_connection: createConnectionMock,
      } as unknown as ReturnType<typeof getInfraStore>);

      const store = { $id: "microservice-1" };
      await VeaseExtensionAPI.register_microservice(store);

      expect(registerMicroserviceMock).toHaveBeenCalledWith(store);
      expect(createConnectionMock).toHaveBeenCalledWith();
    });

    test("unregister_microservice delegates to the infra store", () => {
      const unregisterMicroserviceMock = vi.fn<(id: string) => void>();
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
      vi.mocked(getInfraStore).mockReturnValue({
        unregister_microservice: unregisterMicroserviceMock,
      } as unknown as ReturnType<typeof getInfraStore>);

      VeaseExtensionAPI.unregister_microservice("microservice-1");

      expect(unregisterMicroserviceMock).toHaveBeenCalledWith("microservice-1");
    });
  });
});

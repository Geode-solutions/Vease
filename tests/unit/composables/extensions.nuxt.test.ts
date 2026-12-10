import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type Bowser from "bowser";
import { importExtensionURL } from "@ogw_front/utils/extension";
import { mockAppStoreWithLoadedExtensions } from "@vease_tests/utils/app_store_mocks";
import { mockAuthComposable } from "@vease_tests/utils/auth_composable_mock";
import { mockPlatform } from "@vease_tests/utils/platform_mock";
import { setupActivePinia } from "@vease_tests/utils";
import { useAPIStore } from "@ogw_front/stores/api";
import type { useAppStore } from "@ogw_front/stores/app";
import type { useAuth } from "@vease/composables/auth";
import { useExtensions } from "@vease/composables/extensions";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@ogw_front/stores/app"), () => ({
  useAppStore: vi.fn<typeof useAppStore>(),
}));

vi.mock(import("@ogw_front/utils/extension"), () => ({
  importExtensionURL: vi.fn<typeof importExtensionURL>().mockResolvedValue([]),
}));

vi.mock(import("bowser"), () => {
  const bowserStub = { getParser: vi.fn<typeof Bowser.getParser>() };
  return {
    // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full module export type, established repo pattern.
    default: bowserStub as unknown as typeof Bowser,
  };
});

type ApiRequestArgs = Parameters<ReturnType<typeof useAPIStore>["request"]>[0];

const mockUser = { getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("token-123") };

describe("useExtensions composable", () => {
  beforeEach(() => {
    setupActivePinia();
    mockUser.getIdToken.mockClear();
    mockPlatform("Linux");
    mockAuthComposable(true, mockUser);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("allowedExtensions", () => {
    test("returns an empty array when the user is not authenticated", async () => {
      mockAuthComposable(false, mockUser);
      const apiStore = useAPIStore();
      const apiSpy = vi.spyOn(apiStore, "request");

      const { allowedExtensions } = useExtensions();
      const result = await allowedExtensions();

      expect(result).toStrictEqual([]);
      expect(apiSpy).not.toHaveBeenCalled();
    });

    test("requests the extension list with a bearer token when authenticated", async () => {
      const apiStore = useAPIStore();
      const apiSpy = vi
        .spyOn(apiStore, "request")
        .mockResolvedValue({ extensions: [{ id: "ext-1", version: "1.0.0" }] });

      const { allowedExtensions } = useExtensions();
      const result = await allowedExtensions();

      expect(mockUser.getIdToken).toHaveBeenCalledWith();

      /* oxlint-disable no-unsafe-type-assertion -- expect.objectContaining is typed as `any`; this matcher genuinely satisfies ApiRequestArgs["schema"] at runtime. */
      const listSchema = expect.objectContaining({
        $id: "cloud_api/extensions/list",
      }) as ApiRequestArgs["schema"];

      /* oxlint-enable no-unsafe-type-assertion */
      expect(apiSpy).toHaveBeenCalledWith({
        schema: listSchema,
        headers: { Authorization: "Bearer token-123" },
      });
      expect(result).toStrictEqual([{ id: "ext-1", version: "1.0.0" }]);
    });

    test("returns an empty array when an extension has no version", async () => {
      const apiStore = useAPIStore();
      vi.spyOn(apiStore, "request").mockResolvedValue({
        extensions: [{ id: "ext-1", version: "1.0.0" }, { id: "ext-2" }],
      });

      const { allowedExtensions } = useExtensions();
      const result = await allowedExtensions();

      expect(result).toStrictEqual([]);
    });
  });

  describe("downloadExtension", () => {
    test("throws when the user is not authenticated", async () => {
      mockAuthComposable(false, mockUser);
      const { downloadExtension } = useExtensions();

      await expect(downloadExtension("ext-1")).rejects.toThrow("User not authenticated");
    });

    test("requests the download URL and builds the extension file name from the platform", async () => {
      mockPlatform("Windows");
      const apiStore = useAPIStore();
      const apiSpy = vi
        .spyOn(apiStore, "request")
        .mockResolvedValue({ url: "https://example.com/ext-1.vext" });

      const { downloadExtension } = useExtensions();
      const result = await downloadExtension("ext-1");

      /* oxlint-disable no-unsafe-type-assertion -- expect.objectContaining is typed as `any`; this matcher genuinely satisfies ApiRequestArgs["schema"] at runtime. */
      const downloadSchema = expect.objectContaining({
        $id: "cloud_api/extensions/download",
      }) as ApiRequestArgs["schema"];

      /* oxlint-enable no-unsafe-type-assertion */
      expect(apiSpy).toHaveBeenCalledWith({
        schema: downloadSchema,
        params: { extension: "ext-1", platform: "win32" },
        headers: { Authorization: "Bearer token-123" },
      });
      expect(result).toStrictEqual({
        url: "https://example.com/ext-1.vext",
        extensionFileName: "ext-1-win32.vext",
      });
    });

    test("falls back to 'unknown' platform for an unrecognized OS", async () => {
      mockPlatform("BeOS");
      const apiStore = useAPIStore();
      vi.spyOn(apiStore, "request").mockResolvedValue({ url: "https://example.com/ext-1.vext" });

      const { downloadExtension } = useExtensions();
      const result = await downloadExtension("ext-1");

      expect(result.extensionFileName).toBe("ext-1-unknown.vext");
    });
  });

  describe("updateExtensions", () => {
    test("does nothing in development mode", async () => {
      vi.stubEnv("NODE_ENV", "development");
      mockAppStoreWithLoadedExtensions([{ id: "ext-1", metadata: { version: "1.0.0" } }]);
      const apiStore = useAPIStore();
      const apiSpy = vi.spyOn(apiStore, "request");

      const { updateExtensions } = useExtensions();
      await updateExtensions();

      expect(apiSpy).not.toHaveBeenCalled();
      expect(importExtensionURL).not.toHaveBeenCalled();
    });

    test("downloads and imports a loaded extension when a newer version is available", async () => {
      vi.stubEnv("NODE_ENV", "production");
      mockAppStoreWithLoadedExtensions([{ id: "ext-1", metadata: { version: "1.0.0" } }]);
      const responseBySchemaId = new Map<string, unknown>([
        ["cloud_api/extensions/list", { extensions: [{ id: "ext-1", version: "2.0.0" }] }],
        ["cloud_api/extensions/download", { url: "https://example.com/ext-1.vext" }],
      ]);
      const apiStore = useAPIStore();
      vi.spyOn(apiStore, "request").mockImplementation(
        async ({ schema }: { schema: { $id: string } }) => {
          await Promise.resolve();
          return responseBySchemaId.get(schema.$id);
        },
      );

      const { updateExtensions } = useExtensions();
      await updateExtensions();

      expect(importExtensionURL).toHaveBeenCalledWith(
        { url: "https://example.com/ext-1.vext", extensionFileName: "ext-1-linux.vext" },
        "token-123",
      );
    });

    test("skips a loaded extension that is already up to date", async () => {
      vi.stubEnv("NODE_ENV", "production");
      mockAppStoreWithLoadedExtensions([{ id: "ext-1", metadata: { version: "2.0.0" } }]);
      const apiStore = useAPIStore();
      vi.spyOn(apiStore, "request").mockResolvedValue({
        extensions: [{ id: "ext-1", version: "2.0.0" }],
      });

      const { updateExtensions } = useExtensions();
      await updateExtensions();

      expect(importExtensionURL).not.toHaveBeenCalled();
    });

    test("skips a loaded extension that is not in the allowed remote list", async () => {
      vi.stubEnv("NODE_ENV", "production");
      mockAppStoreWithLoadedExtensions([{ id: "ext-unlisted", metadata: { version: "1.0.0" } }]);
      const apiStore = useAPIStore();
      vi.spyOn(apiStore, "request").mockResolvedValue({
        extensions: [{ id: "ext-1", version: "2.0.0" }],
      });

      const { updateExtensions } = useExtensions();
      await updateExtensions();

      expect(importExtensionURL).not.toHaveBeenCalled();
    });
  });
});

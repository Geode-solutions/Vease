// Third party imports
import Bowser from "bowser";
import { vi } from "vitest";

// Local imports
import type { Extension } from "@vease/composables/extension_metadata";
import type { ToolDefinition } from "@vease/stores/user_interface";
import { useAppStore } from "@ogw_front/stores/app";

// The app store mocks require the test file to vi.mock @ogw_front/stores/app, mockPlatform to vi.mock bowser

function mockPlatform(osName: string): void {
  const parserStub = {
    getOS: (): { name: string } => ({ name: osName }),
  };
  vi.mocked(Bowser.getParser).mockReturnValue(
    // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full return type, established repo pattern.
    parserStub as unknown as ReturnType<typeof Bowser.getParser>,
  );
}

function mockAppStoreWithLoadedExtensions(
  loadedExtensions: { id: string; metadata: unknown }[],
): void {
  const appStoreStub = {
    getLoadedExtensions: vi.fn<() => typeof loadedExtensions>().mockReturnValue(loadedExtensions),
  };
  vi.mocked(useAppStore).mockReturnValue(
    // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full store return type, established repo pattern.
    appStoreStub as unknown as ReturnType<typeof useAppStore>,
  );
}

function mockGlobalComponents(globalComponents: Map<string, Map<string, unknown>>): void {
  vi.mocked(useAppStore).mockReturnValue(
    // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial Pinia store, see tests/unit/server/utils/data_file.nuxt.test.ts
    { globalComponents } as unknown as ReturnType<typeof useAppStore>,
  );
}

function mockInstalledExtensions(installedIds: string[]): void {
  const appStoreStub = {
    getExtension: (id: string): { id: string } | undefined => {
      if (installedIds.includes(id)) {
        return { id };
      }
      return undefined;
    },
  };
  vi.mocked(useAppStore).mockReturnValue(
    // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full store return type, established repo pattern.
    appStoreStub as unknown as ReturnType<typeof useAppStore>,
  );
}

function extensionStringField(
  ext: Extension,
  key: "name" | "description" | "version",
): string | undefined {
  const value = ext[key];
  return typeof value === "string" ? value : undefined;
}

function isToolDefinitionArray(value: unknown): value is ToolDefinition[] {
  return Array.isArray(value);
}

export {
  extensionStringField,
  isToolDefinitionArray,
  mockAppStoreWithLoadedExtensions,
  mockGlobalComponents,
  mockInstalledExtensions,
  mockPlatform,
};

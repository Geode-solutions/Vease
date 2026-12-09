// Third party imports
import { vi } from "vitest";

// Local imports
import { useAppStore } from "@ogw_front/stores/app";

// The helpers below require the test file to vi.mock the app store

type AppStore = ReturnType<typeof useAppStore>;

// A stub only implements the members the component under test reads
function isAppStoreStub(stub: object, member: keyof AppStore): stub is AppStore {
  return member in stub;
}

function mockGlobalComponents(globalComponents: Map<string, Map<string, unknown>>): void {
  vi.mocked(useAppStore, { partial: true }).mockReturnValue({ globalComponents });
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
  if (!isAppStoreStub(appStoreStub, "getExtension")) {
    throw new Error("The app store stub has no getExtension");
  }
  vi.mocked(useAppStore).mockReturnValue(appStoreStub);
}

function mockAppStoreWithLoadedExtensions(
  loadedExtensions: { id: string; metadata: unknown }[],
): void {
  const appStoreStub = {
    getLoadedExtensions: vi.fn<() => typeof loadedExtensions>().mockReturnValue(loadedExtensions),
  };
  if (!isAppStoreStub(appStoreStub, "getLoadedExtensions")) {
    throw new Error("The app store stub has no getLoadedExtensions");
  }
  vi.mocked(useAppStore).mockReturnValue(appStoreStub);
}

export { mockAppStoreWithLoadedExtensions, mockGlobalComponents, mockInstalledExtensions };

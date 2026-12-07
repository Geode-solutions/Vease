// Third party imports
import { type Mock, vi } from "vitest";

// Local imports
import type { AppSettings } from "~~/electron/app_settings_utils";

type WriteSettings = (settings: AppSettings) => Promise<unknown>;

// The desktop app: the settings of every launch, kept in its settings.json. Returns its writer
function mockDesktopSettings(appSettings: AppSettings): Mock<WriteSettings> {
  const writeSettings = vi.fn<WriteSettings>(async () => {
    await Promise.resolve();
  });
  Object.assign(globalThis, {
    electronAPI: { app_settings: appSettings, app_settings_write: writeSettings },
  });
  return writeSettings;
}

// Back to the browser, without the desktop API
function clearDesktopSettings(): void {
  Reflect.deleteProperty(globalThis, "electronAPI");
}

export { clearDesktopSettings, mockDesktopSettings };

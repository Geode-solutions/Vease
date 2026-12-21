// Third party imports
import { describe, expect, test, vi } from "vitest";
import { recordWindowToken, windowMicroservicesToken } from "~~/utils/desktop_server";
import { fakeTokenWindow } from "@vease_tests/utils/desktop_main_harness";

vi.setConfig({ testTimeout: 10_000 });

describe("desktop window tokens", () => {
  test("a window's token is found by its webContents id until the window is closed", () => {
    const first = fakeTokenWindow(1);
    recordWindowToken(first.window, "first-token");
    recordWindowToken(fakeTokenWindow(2).window, "second-token");

    expect(windowMicroservicesToken(1)).toBe("first-token");
    expect(windowMicroservicesToken(2)).toBe("second-token");
    expect(windowMicroservicesToken(3)).toBeUndefined();

    first.close();

    expect(windowMicroservicesToken(1)).toBeUndefined();
    expect(windowMicroservicesToken(2)).toBe("second-token");
  });
});

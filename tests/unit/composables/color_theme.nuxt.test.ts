import { DARK_THEME_NAME, LIGHT_THEME_NAME } from "@vease/utils/brand_themes";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearDesktopSettings,
  mockDesktopSettings,
} from "@vease_tests/utils/desktop_settings_harness";
import { SWITCHING_CLASS } from "@vease/composables/color_theme";
import { mountColorTheme } from "@vease_tests/utils/color_theme_harness";
import { nextTick } from "vue";

vi.setConfig({ testTimeout: 10_000 });

const STORAGE_KEY = "vease-color-theme";

describe("color theme", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test("defaults to the light theme", () => {
    const { colorTheme, isDark } = mountColorTheme();

    expect(colorTheme.value).toBe(LIGHT_THEME_NAME);
    expect(isDark.value).toBe(false);
  });

  test("toggles between light and dark and remembers the choice", async () => {
    const { isDark, toggleColorTheme } = mountColorTheme();

    toggleColorTheme();
    await nextTick();

    expect(isDark.value).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(DARK_THEME_NAME));

    toggleColorTheme();
    await nextTick();

    expect(isDark.value).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(LIGHT_THEME_NAME));
  });

  test("applies the theme stored raw by a previous version", () => {
    localStorage.setItem(STORAGE_KEY, DARK_THEME_NAME);
    const { applyStoredColorTheme, isDark } = mountColorTheme();

    applyStoredColorTheme();

    expect(isDark.value).toBe(true);
  });

  test("turns the CSS transitions off while the theme changes", async () => {
    const { toggleColorTheme } = mountColorTheme();
    const root = document.documentElement;

    toggleColorTheme();

    expect(root.classList.contains(SWITCHING_CLASS)).toBe(true);

    await vi.waitFor(() => {
      expect(root.classList.contains(SWITCHING_CLASS)).toBe(false);
    });
  });

  test("falls back to light on an unknown stored value", () => {
    localStorage.setItem(STORAGE_KEY, "solarized");
    const { applyStoredColorTheme, isDark } = mountColorTheme();

    applyStoredColorTheme();

    expect(isDark.value).toBe(false);
  });
});

describe("color theme on desktop", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    clearDesktopSettings();
  });

  test("reads the saved theme and saves the choice in the settings file", async () => {
    const writeSettings = mockDesktopSettings({ colorTheme: DARK_THEME_NAME });
    const { applyStoredColorTheme, isDark, toggleColorTheme } = mountColorTheme();

    applyStoredColorTheme();

    expect(isDark.value).toBe(true);

    toggleColorTheme();
    await nextTick();

    expect(writeSettings).toHaveBeenCalledWith({ colorTheme: LIGHT_THEME_NAME });
    // The browser storage of the desktop app is cleared on every launch: not used
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  test("falls back to light on invalid saved settings", () => {
    mockDesktopSettings({ colorTheme: "solarized" });
    const { applyStoredColorTheme, isDark } = mountColorTheme();

    applyStoredColorTheme();

    expect(isDark.value).toBe(false);
  });
});

import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  clickDialogButton,
  mountSaveBeforeOpenDialog,
  pressEscape,
} from "@vease_tests/utils/save_before_open_dialog_harness";
import { setupActivePinia } from "@vease_tests/utils";

vi.setConfig({ testTimeout: 10_000 });

describe("save before open dialog", () => {
  beforeEach(() => {
    setupActivePinia();
    document.body.innerHTML = "";
  });

  test("shows the question", () => {
    mountSaveBeforeOpenDialog();

    expect(document.body.textContent).toContain("Save the current project?");
    expect(document.body.textContent).toContain("The open project will be replaced.");
  });

  test.each([
    ["saveBeforeOpenCancel", "cancel"],
    ["saveBeforeOpenDiscard", "discard"],
    ["saveBeforeOpenSave", "save"],
  ])("%s chooses %s", async (testId, choice) => {
    const wrapper = mountSaveBeforeOpenDialog();
    await clickDialogButton(wrapper, testId);

    expect(wrapper.emitted("choose")).toStrictEqual([[choice]]);
  });

  test("escape cancels", async () => {
    const wrapper = mountSaveBeforeOpenDialog();
    await pressEscape(wrapper);

    expect(wrapper.emitted("choose")).toStrictEqual([["cancel"]]);
  });
});

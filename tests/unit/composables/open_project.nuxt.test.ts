import { beforeEach, describe, expect, test, vi } from "vitest";
import { exportProject, loadProject } from "@ogw_front/composables/project_manager";
import { mockOpenData, openOverData, projectFile } from "@vease_tests/utils/open_project_harness";
import type { CheckedProject } from "@ogw_front/utils/project_file/types";
import { ProjectFileError } from "@ogw_front/utils/project_file/errors";
import { readProjectFile } from "@ogw_front/composables/project_manager_helpers/read";
import { setupActivePinia } from "@vease_tests/utils";
import type { useDataStore } from "@ogw_front/stores/data";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useOpenProject } from "@vease/composables/open_project";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/composables/project_manager"), () => ({
  exportProject: vi.fn<typeof exportProject>(),
  loadProject: vi.fn<typeof loadProject>(),
}));

vi.mock(import("@ogw_front/composables/project_manager_helpers/read"), () => ({
  readProjectFile: vi.fn<typeof readProjectFile>(),
}));

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

const PROJECT: CheckedProject = {
  stores: {},
  extensions: {},
  saved: {},
  skipped: [],
  warnings: [],
};
const REFUSED = "This project was saved by a newer version of the app (project format 99)";

describe("open project", () => {
  beforeEach(() => {
    setupActivePinia();
    vi.mocked(exportProject).mockReset();
    vi.mocked(loadProject).mockReset();
    vi.mocked(readProjectFile).mockReset();
    vi.mocked(readProjectFile).mockResolvedValue(PROJECT);
  });

  test("loads at once when no data is open", async () => {
    mockOpenData([]);
    const file = projectFile();
    const { openProject, pendingChoice } = useOpenProject();
    await openProject(file);

    expect(pendingChoice.value).toBe(false);
    expect(loadProject).toHaveBeenCalledExactlyOnceWith(file, PROJECT);
  });

  test("loading closes the open panel", async () => {
    mockOpenData([]);
    const userInterfaceStore = useUserInterfaceStore();
    userInterfaceStore.setShowStepper(true);
    await useOpenProject().openProject(projectFile());

    expect(userInterfaceStore.showStepper).toBe(false);
  });

  test("cancel keeps the open panel", async () => {
    const userInterfaceStore = useUserInterfaceStore();
    userInterfaceStore.setShowStepper(true);
    const { opening } = await openOverData();
    useOpenProject().choose("cancel");
    await opening;

    expect(userInterfaceStore.showStepper).toBe(true);
  });

  test("cancel neither saves nor loads", async () => {
    const { opening } = await openOverData();
    const { choose, pendingChoice } = useOpenProject();

    expect(pendingChoice.value).toBe(true);

    choose("cancel");
    await opening;

    expect(pendingChoice.value).toBe(false);
    expect(exportProject).not.toHaveBeenCalled();
    expect(loadProject).not.toHaveBeenCalled();
  });

  test("save exports then loads", async () => {
    const { opening } = await openOverData();
    useOpenProject().choose("save");
    await opening;

    const callOrder = [
      ...vi.mocked(exportProject).mock.invocationCallOrder,
      ...vi.mocked(loadProject).mock.invocationCallOrder,
    ];

    expect(exportProject).toHaveBeenCalledExactlyOnceWith();
    expect(loadProject).toHaveBeenCalledExactlyOnceWith(expect.any(File), PROJECT);
    expect(callOrder).toStrictEqual(callOrder.toSorted((first, second) => first - second));
  });

  test("a failed save does not load", async () => {
    vi.mocked(exportProject).mockRejectedValue(new Error("export failed"));
    const { opening } = await openOverData();
    useOpenProject().choose("save");
    await opening;

    expect(loadProject).not.toHaveBeenCalled();
  });

  test("discard loads without saving", async () => {
    const { opening } = await openOverData();
    useOpenProject().choose("discard");
    await opening;

    expect(exportProject).not.toHaveBeenCalled();
    expect(loadProject).toHaveBeenCalledExactlyOnceWith(expect.any(File), PROJECT);
  });

  test("a refused file shows its error and asks nothing", async () => {
    vi.mocked(readProjectFile).mockRejectedValue(new ProjectFileError(REFUSED));
    mockOpenData([]);
    const { openProject, pendingChoice } = useOpenProject();
    await openProject(projectFile());

    expect(pendingChoice.value).toBe(false);
    expect(loadProject).not.toHaveBeenCalled();
    expect(useFeedbackStore().feedbacks.map((feedback) => feedback.description)).toStrictEqual([
      REFUSED,
    ]);
  });
});

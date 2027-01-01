import { beforeEach, describe, expect, test, vi } from "vitest";
import { cloudProject, pendingLoad } from "@vease_tests/utils/cloud_project_fixtures";
import { exportProject, loadProject } from "@ogw_front/composables/project_manager";
import { mockOpenData, openOverData, projectFile } from "@vease_tests/utils/open_project_harness";
import type { CheckedProject } from "@ogw_front/utils/project_file/types";
import { ProjectFileError } from "@ogw_front/utils/project_file/errors";
import { flushPromises } from "@vue/test-utils";
import { readProjectFile } from "@ogw_front/composables/project_manager_helpers/read";
import { setupActivePinia } from "@vease_tests/utils";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import type { useDataStore } from "@ogw_front/stores/data";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useOpenProject } from "@vease/composables/open_project";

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
// As read by an app that does not know a part of the data: the load leaves it out
const INCOMPLETE: CheckedProject = { ...PROJECT, skipped: ["unknown"], warnings: ["Skipped"] };
const INCOMPLETE_WARNING =
  "This project contains data this version of Vease doesn't know. Saving it to the cloud will create a new project, so the original stays complete.";
const PREVIOUS = cloudProject("previous");

// The load is mocked: the warnings of the file itself are not shown
function shownWarnings(): unknown[] {
  return useFeedbackStore().feedbacks.map(({ type, description }) => ({ type, description }));
}

describe("the cloud project of an opened project", () => {
  beforeEach(() => {
    setupActivePinia();
    vi.mocked(exportProject).mockReset();
    vi.mocked(loadProject).mockReset();
    vi.mocked(readProjectFile).mockReset();
    vi.mocked(readProjectFile).mockResolvedValue(PROJECT);
    mockOpenData([]);
  });

  test("a cloud open links its project once loaded", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(PREVIOUS);
    const load = pendingLoad();
    vi.mocked(loadProject).mockReturnValueOnce(load.promise);
    const opening = useOpenProject().openProject(projectFile(), cloudProject("opened"));
    await flushPromises();

    expect(store.current).toBeUndefined();

    load.resolve();

    await expect(opening).resolves.toBe(true);
    expect(store.current).toStrictEqual(cloudProject("opened"));
  });

  test("a local open unlinks the cloud project", async () => {
    const store = useCloudProjectStore();
    const { openProject } = useOpenProject();
    await openProject(projectFile(), cloudProject("opened"));

    await expect(openProject(projectFile())).resolves.toBe(true);
    expect(store.current).toBeUndefined();
  });

  test("cancel keeps the cloud project", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(PREVIOUS);
    const { opening } = await openOverData();
    useOpenProject().choose("cancel");

    await expect(opening).resolves.toBe(false);
    expect(store.current).toStrictEqual(PREVIOUS);
  });

  test("a failed save keeps the cloud project", async () => {
    vi.mocked(exportProject).mockRejectedValue(new Error("export failed"));
    const store = useCloudProjectStore();
    store.setCurrent(PREVIOUS);
    const { opening } = await openOverData();
    useOpenProject().choose("save");

    await expect(opening).resolves.toBe(false);
    expect(store.current).toStrictEqual(PREVIOUS);
  });

  test("a refused file keeps the cloud project", async () => {
    vi.mocked(readProjectFile).mockRejectedValue(new ProjectFileError("Too new"));
    const store = useCloudProjectStore();
    store.setCurrent(PREVIOUS);

    await expect(
      useOpenProject().openProject(projectFile(), cloudProject("refused")),
    ).resolves.toBe(false);
    expect(store.current).toStrictEqual(PREVIOUS);
  });

  test("a failed load leaves no cloud project", async () => {
    vi.mocked(loadProject).mockRejectedValue(new Error("upload failed"));
    const store = useCloudProjectStore();
    store.setCurrent(PREVIOUS);

    await expect(
      useOpenProject().openProject(projectFile(), cloudProject("failed")),
    ).rejects.toThrow("upload failed");
    expect(store.current).toBeUndefined();
  });

  test("an account change while the file is read leaves no cloud project", async () => {
    const { promise, resolve } = Promise.withResolvers<CheckedProject>();
    vi.mocked(readProjectFile).mockReturnValueOnce(promise);
    const opening = useOpenProject().openProject(projectFile(), cloudProject("reading"));
    useCloudProjectStore().forgetAccount();
    resolve(PROJECT);

    await expect(opening).resolves.toBe(true);
    expect(useCloudProjectStore().current).toBeUndefined();
  });

  test("an account change at the save question leaves no cloud project", async () => {
    const { opening } = await openOverData(cloudProject("waiting"));
    useCloudProjectStore().forgetAccount();
    useOpenProject().choose("discard");

    await expect(opening).resolves.toBe(true);
    expect(useCloudProjectStore().current).toBeUndefined();
  });

  test("an account change during a load leaves no cloud project", async () => {
    const load = pendingLoad();
    vi.mocked(loadProject).mockReturnValueOnce(load.promise);
    const opening = useOpenProject().openProject(projectFile(), cloudProject("loading"));
    await flushPromises();
    useCloudProjectStore().forgetAccount();
    load.resolve();

    await expect(opening).resolves.toBe(true);
    expect(useCloudProjectStore().current).toBeUndefined();
  });

  test("a cloud project with skipped data loads unlinked and says why after the load", async () => {
    vi.mocked(readProjectFile).mockResolvedValue(INCOMPLETE);
    const store = useCloudProjectStore();
    store.setCurrent(PREVIOUS);
    const load = pendingLoad();
    vi.mocked(loadProject).mockReturnValueOnce(load.promise);
    const opening = useOpenProject().openProject(projectFile(), cloudProject("incomplete"));
    await flushPromises();

    expect(shownWarnings()).toStrictEqual([]);

    load.resolve();

    await expect(opening).resolves.toBe(true);
    expect(loadProject).toHaveBeenCalledExactlyOnceWith(expect.any(File), INCOMPLETE);
    expect(store.current).toBeUndefined();
    expect(shownWarnings()).toStrictEqual([{ type: "warning", description: INCOMPLETE_WARNING }]);
  });

  // The overlap already prevents the link: the skipped data is not what does
  test("overlapping cloud loads with skipped data leave no link and do not warn", async () => {
    vi.mocked(readProjectFile).mockResolvedValue(INCOMPLETE);
    const loads = [pendingLoad(), pendingLoad()];
    const openings = loads.map(async ({ promise }, index) => {
      vi.mocked(loadProject).mockReturnValueOnce(promise);
      await useOpenProject().openProject(projectFile(), cloudProject(`incomplete ${index}`));
    });
    await flushPromises();

    expect(loadProject).toHaveBeenCalledTimes(loads.length);

    for (const load of loads) {
      load.resolve();
    }
    await Promise.all(openings);

    expect(useCloudProjectStore().current).toBeUndefined();
    expect(shownWarnings()).toStrictEqual([]);
  });

  test("a warning about an extension keeps the link", async () => {
    vi.mocked(readProjectFile).mockResolvedValue({
      ...PROJECT,
      warnings: ["The extension is not installed"],
    });
    await useOpenProject().openProject(projectFile(), cloudProject("opened"));

    expect(useCloudProjectStore().current).toStrictEqual(cloudProject("opened"));
    expect(shownWarnings()).toStrictEqual([]);
  });

  test("a local file with skipped data adds no warning", async () => {
    vi.mocked(readProjectFile).mockResolvedValue(INCOMPLETE);
    await useOpenProject().openProject(projectFile());

    expect(shownWarnings()).toStrictEqual([]);
  });

  test("no warning when the account change already prevents the link", async () => {
    vi.mocked(readProjectFile).mockResolvedValue(INCOMPLETE);
    const load = pendingLoad();
    vi.mocked(loadProject).mockReturnValueOnce(load.promise);
    const opening = useOpenProject().openProject(projectFile(), cloudProject("incomplete"));
    await flushPromises();
    useCloudProjectStore().forgetAccount();
    load.resolve();
    await opening;

    expect(shownWarnings()).toStrictEqual([]);
  });
});

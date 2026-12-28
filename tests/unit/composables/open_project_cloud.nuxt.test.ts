import { beforeEach, describe, expect, test, vi } from "vitest";
import { exportProject, loadProject } from "@ogw_front/composables/project_manager";
import { mockOpenData, openOverData, projectFile } from "@vease_tests/utils/open_project_harness";
import type { CheckedProject } from "@ogw_front/utils/project_file/types";
import { ProjectFileError } from "@ogw_front/utils/project_file/errors";
import { cloudProject } from "@vease_tests/utils/cloud_project_fixtures";
import { flushPromises } from "@vue/test-utils";
import { readProjectFile } from "@ogw_front/composables/project_manager_helpers/read";
import { setupActivePinia } from "@vease_tests/utils";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import type { useDataStore } from "@ogw_front/stores/data";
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

const PROJECT: CheckedProject = { stores: {}, extensions: {}, saved: {}, warnings: [] };
const PREVIOUS = cloudProject("previous");

// The next load stays pending until the test ends it
function pendingLoad(): { resolve: () => void } {
  const { promise, resolve } = Promise.withResolvers<undefined>();
  vi.mocked(loadProject).mockReturnValueOnce(promise);
  return {
    resolve: (): void => {
      resolve(undefined);
    },
  };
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

  test.each([
    { later: "a local file", laterProject: undefined },
    { later: "another cloud project", laterProject: cloudProject("later") },
  ])("a slow cloud open ending after $later does not link", async ({ laterProject }) => {
    const slow = pendingLoad();
    const { openProject } = useOpenProject();
    const slowOpening = openProject(projectFile(), cloudProject("slow"));
    await flushPromises();
    await openProject(projectFile(), laterProject);
    slow.resolve();
    await slowOpening;

    expect(useCloudProjectStore().current).toStrictEqual(laterProject);
  });

  test.each([
    { later: "a local file", laterProject: undefined },
    { later: "another cloud project", laterProject: cloudProject("later") },
  ])("a cloud open ending before $later does not link", async ({ laterProject }) => {
    const slow = pendingLoad();
    const later = pendingLoad();
    const store = useCloudProjectStore();
    const { openProject } = useOpenProject();
    const slowOpening = openProject(projectFile(), cloudProject("slow"));
    await flushPromises();
    const laterOpening = openProject(projectFile(), laterProject);
    await flushPromises();
    slow.resolve();
    await slowOpening;

    expect(store.current).toBeUndefined();

    later.resolve();
    await laterOpening;

    expect(store.current).toStrictEqual(laterProject);
  });

  test("a later open that is cancelled does not stop the slow one from linking", async () => {
    const slow = pendingLoad();
    const { openProject, choose } = useOpenProject();
    const slowOpening = openProject(projectFile(), cloudProject("slow"));
    await flushPromises();
    const { opening } = await openOverData();
    choose("cancel");
    await opening;
    slow.resolve();
    await slowOpening;

    expect(useCloudProjectStore().current).toStrictEqual(cloudProject("slow"));
  });
});

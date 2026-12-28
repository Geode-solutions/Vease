// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { exportProject, loadProject } from "@ogw_front/composables/project_manager";
import type { CheckedProject } from "@ogw_front/utils/project_file/types";
import { readProjectFile } from "@ogw_front/composables/project_manager_helpers/read";
import type { useDataStore } from "@ogw_front/stores/data";

// Local imports
import {
  LINK,
  answerDownload,
  startProjectLink,
  visit,
} from "@vease_tests/utils/project_link_harness";
import { mockOpenData, openOverData, projectFile } from "@vease_tests/utils/open_project_harness";
import { PROJECT } from "@vease_tests/utils/cloud_projects_harness";
import { pendingLoad } from "@vease_tests/utils/cloud_project_fixtures";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useOpenProject } from "@vease/composables/open_project";
import { useProjectLink } from "@vease/composables/project_link";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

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

const CHECKED: CheckedProject = {
  stores: {},
  extensions: {},
  saved: {},
  skipped: [],
  warnings: [],
};

// The names of the files loaded, in order
function loadedFiles(): string[] {
  return vi.mocked(loadProject).mock.calls.map(([file]) => file.name);
}

// The link is ready to open, and has had the time to
async function followLink(): Promise<void> {
  answerDownload();
  void useProjectLink().openLinkedProject();
  await vi.runAllTimersAsync();
}

describe("a project link opened while another project is", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(exportProject).mockReset();
    vi.mocked(loadProject).mockReset();
    vi.mocked(readProjectFile).mockReset();
    vi.mocked(readProjectFile).mockResolvedValue(CHECKED);
    mockOpenData([]);
    startProjectLink(LINK, true);
  });

  afterEach(() => {
    vi.useRealTimers();
    visit("/");
    vi.unstubAllGlobals();
  });

  test("waits for a local project to be loaded", async () => {
    const load = pendingLoad();
    vi.mocked(loadProject).mockReturnValueOnce(load.promise);
    void useOpenProject().openProject(projectFile());
    await followLink();

    expect(loadedFiles()).toStrictEqual(["project.vease"]);

    load.resolve();
    await vi.runAllTimersAsync();

    expect(loadedFiles()).toStrictEqual(["project.vease", "Model.vease"]);
    expect(useCloudProjectStore().current).toStrictEqual(PROJECT);
  });

  // The controller loads without going through openProject
  test("waits for a load of the controller", async () => {
    const load = pendingLoad();
    void useCloudProjectStore().trackLoad(async () => {
      await load.promise;
    });
    await followLink();

    expect(loadedFiles()).toStrictEqual([]);

    load.resolve();
    await vi.runAllTimersAsync();

    expect(loadedFiles()).toStrictEqual(["Model.vease"]);
    expect(useCloudProjectStore().current).toStrictEqual(PROJECT);
  });

  test("leaves an open save question to the user", async () => {
    const { choose, pendingChoice } = useOpenProject();
    const { opening } = await openOverData();
    await followLink();

    expect(pendingChoice.value).toBe(true);
    expect(loadedFiles()).toStrictEqual([]);

    mockOpenData([]);
    choose("cancel");
    await vi.runAllTimersAsync();

    await expect(opening).resolves.toBe(false);
    expect(loadedFiles()).toStrictEqual(["Model.vease"]);
  });

  test("waits for the save the user chose, then for its load", async () => {
    const save = Promise.withResolvers<{ result: Blob }>();
    vi.mocked(exportProject).mockReturnValueOnce(save.promise);
    await openOverData();
    useOpenProject().choose("save");
    await followLink();

    expect(loadedFiles()).toStrictEqual([]);

    mockOpenData([]);
    save.resolve({ result: new Blob([]) });
    await vi.runAllTimersAsync();

    expect(loadedFiles()).toStrictEqual(["project.vease", "Model.vease"]);
  });
});

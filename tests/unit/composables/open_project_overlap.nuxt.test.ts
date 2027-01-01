import { beforeEach, describe, expect, test, vi } from "vitest";
import { cloudProject, pendingLoad } from "@vease_tests/utils/cloud_project_fixtures";
import { importProject, loadProject } from "@ogw_front/composables/project_manager";
import { mockOpenData, openOverData, projectFile } from "@vease_tests/utils/open_project_harness";
import type { CloudProject } from "@vease/composables/cloud_projects";
import { flushPromises } from "@vue/test-utils";
import { importProjectFile } from "@vease/utils/controller/handlers/import_project";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import type { readProjectFile } from "@ogw_front/composables/project_manager_helpers/read";
import { setupActivePinia } from "@vease_tests/utils";
import { useAppStore } from "@ogw_front/stores/app";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import type { useDataStore } from "@ogw_front/stores/data";
import { useOpenProject } from "@vease/composables/open_project";

vi.setConfig({ testTimeout: 10_000 });

mockNuxtImport("$fetch", () => vi.fn<() => Promise<Blob>>().mockResolvedValue(new Blob()));

vi.mock(import("@ogw_front/composables/project_manager"), () => ({
  exportProject: vi.fn<() => Promise<{ result: Blob }>>(),
  importProject: vi.fn<typeof importProject>(),
  loadProject: vi.fn<typeof loadProject>(),
}));

vi.mock(import("@ogw_front/composables/project_manager_helpers/read"), () => ({
  readProjectFile: vi
    .fn<typeof readProjectFile>()
    .mockResolvedValue({ stores: {}, extensions: {}, saved: {}, skipped: [], warnings: [] }),
}));

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@ogw_front/stores/app"), () => ({
  useAppStore: vi.fn<typeof useAppStore>(),
}));

// A load started and left pending: `end` settles it and waits for what follows
interface StartedLoad {
  end: (outcome?: "fail") => Promise<void>;
}

async function started(
  mock: typeof loadProject | typeof importProject,
  start: () => Promise<unknown>,
): Promise<StartedLoad> {
  const load = pendingLoad();
  vi.mocked(mock).mockReturnValueOnce(load.promise);
  const done = Promise.allSettled([start()]);
  await flushPromises();
  return {
    end: async (outcome): Promise<void> => {
      if (outcome === "fail") {
        load.reject();
      } else {
        load.resolve();
      }
      await done;
    },
  };
}

async function open(cloud?: CloudProject): Promise<StartedLoad> {
  const load = await started(loadProject, async () => {
    await useOpenProject().openProject(projectFile(), cloud);
  });
  return load;
}

async function controllerImport(): Promise<StartedLoad> {
  const params = { downloadUrl: "/download", filename: "scene.vease" };
  const load = await started(importProject, async () => {
    await importProjectFile(params);
  });
  return load;
}

async function openAlone(): Promise<void> {
  const load = await open(cloudProject("alone"));
  await load.end();
}

async function openSecond(): Promise<StartedLoad> {
  const load = await open(cloudProject("second"));
  return load;
}

// What can overlap the slow cloud open
const OVERLAPS = [
  { second: "cloud", startSecond: openSecond },
  { second: "local", startSecond: open },
  { second: "controller", startSecond: controllerImport },
];

describe("overlapping loads", () => {
  beforeEach(() => {
    setupActivePinia();
    vi.mocked(loadProject).mockReset();
    vi.mocked(importProject).mockReset();
    mockOpenData([]);
    vi.mocked(useAppStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- partial store: only its URL is read
      { base_url: "" } as unknown as ReturnType<typeof useAppStore>,
    );
  });

  test.each(OVERLAPS)(
    "a $second load overlapping a cloud one, ending first, leaves no link",
    async ({ startSecond }) => {
      const first = await open(cloudProject("first"));
      const second = await startSecond();
      await second.end();

      expect(useCloudProjectStore().current).toBeUndefined();

      await first.end();

      expect(useCloudProjectStore().current).toBeUndefined();
    },
  );

  test.each(OVERLAPS)(
    "a $second load overlapping a cloud one, ending last, leaves no link",
    async ({ startSecond }) => {
      const first = await open(cloudProject("first"));
      const second = await startSecond();
      await first.end();

      expect(useCloudProjectStore().current).toBeUndefined();

      await second.end();

      expect(useCloudProjectStore().current).toBeUndefined();
    },
  );

  test("a cloud open overlapping a controller import leaves no link", async () => {
    const first = await controllerImport();
    const second = await open(cloudProject("second"));
    await second.end();
    await first.end();

    expect(useCloudProjectStore().current).toBeUndefined();
  });

  test("a load started while an overlapping one still runs does not link", async () => {
    const first = await open(cloudProject("first"));
    const second = await open(cloudProject("second"));
    await first.end();
    const third = await open(cloudProject("third"));
    await second.end();
    await third.end();

    expect(useCloudProjectStore().current).toBeUndefined();
  });

  test.each([undefined, "fail" as const])(
    "a load alone links after overlapping ones ended (%s)",
    async (outcome) => {
      const first = await open(cloudProject("first"));
      const second = await controllerImport();
      await first.end(outcome);
      await second.end(outcome);
      await openAlone();

      expect(useCloudProjectStore().current).toStrictEqual(cloudProject("alone"));
    },
  );

  test("a later open that is cancelled does not count", async () => {
    const first = await open(cloudProject("first"));
    const { opening } = await openOverData();
    useOpenProject().choose("cancel");
    await opening;
    await first.end();

    expect(useCloudProjectStore().current).toStrictEqual(cloudProject("first"));
  });
});

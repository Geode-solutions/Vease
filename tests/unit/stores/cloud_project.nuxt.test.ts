import { beforeEach, describe, expect, test } from "vitest";
import { cloudProject } from "@vease_tests/utils/cloud_project_fixtures";
import { exportRegisteredStores } from "@ogw_front/stores/app_helpers/registry";
import { setupActivePinia } from "@vease_tests/utils";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

describe("cloud project store", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("starts with no project and no dialog", () => {
    const store = useCloudProjectStore();

    expect(store.current).toBeUndefined();
    expect(store.dialog).toBeUndefined();
  });

  test("sets then clears the open project, leaving the dialog", () => {
    const store = useCloudProjectStore();
    store.dialog = "save";
    store.setCurrent(cloudProject("first"));

    expect(store.current).toStrictEqual(cloudProject("first"));

    store.clear();

    expect(store.current).toBeUndefined();
    expect(store.dialog).toBe("save");
  });

  test("a load unlinks at once and links its project once done", () => {
    const store = useCloudProjectStore();
    store.setCurrent(cloudProject("first"));
    const link = store.startLoad();

    expect(store.current).toBeUndefined();

    link(cloudProject("second"));

    expect(store.current).toStrictEqual(cloudProject("second"));
  });

  test("a load of a local file links nothing", () => {
    const store = useCloudProjectStore();
    store.startLoad()();

    expect(store.current).toBeUndefined();
  });

  test("a load followed by another one links nothing", () => {
    const store = useCloudProjectStore();
    const first = store.startLoad();
    const second = store.startLoad();
    first(cloudProject("first"));

    expect(store.current).toBeUndefined();

    second(cloudProject("second"));
    first(cloudProject("first"));

    expect(store.current).toStrictEqual(cloudProject("second"));
  });

  test("a load followed by a clear links nothing", () => {
    const store = useCloudProjectStore();
    const link = store.startLoad();
    store.clear();
    link(cloudProject("first"));

    expect(store.current).toBeUndefined();
  });

  test("is never saved in a project file", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(cloudProject("first"));

    await expect(exportRegisteredStores([store])).resolves.toStrictEqual({});
  });
});

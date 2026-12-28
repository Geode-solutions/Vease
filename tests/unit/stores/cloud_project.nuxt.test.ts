import { beforeEach, describe, expect, test, vi } from "vitest";
import { cloudProject, pendingLoad } from "@vease_tests/utils/cloud_project_fixtures";
import { exportRegisteredStores } from "@ogw_front/stores/app_helpers/registry";
import { setupActivePinia } from "@vease_tests/utils";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

vi.setConfig({ testTimeout: 10_000 });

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

  test("a load unlinks at once and links its project once done", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(cloudProject("first"));
    const load = pendingLoad();
    const tracked = store.trackLoad(async () => {
      await load.promise;
    }, cloudProject("second"));

    expect(store.current).toBeUndefined();

    load.resolve();
    await tracked;

    expect(store.current).toStrictEqual(cloudProject("second"));
  });

  test("a failed load links nothing and rejects", async () => {
    const store = useCloudProjectStore();
    const load = pendingLoad();
    const tracked = store.trackLoad(async () => {
      await load.promise;
    }, cloudProject("first"));
    load.reject();

    await expect(tracked).rejects.toThrow("load failed");
    expect(store.current).toBeUndefined();
  });

  test("a save links its project", () => {
    const store = useCloudProjectStore();
    store.setCurrent(cloudProject("first"));
    const link = store.linkLater();

    expect(store.current).toStrictEqual(cloudProject("first"));

    link(cloudProject("saved"));

    expect(store.current).toStrictEqual(cloudProject("saved"));
  });

  test("a save ending after a load started does not link", async () => {
    const store = useCloudProjectStore();
    const link = store.linkLater();
    await store.trackLoad(async () => {
      await Promise.resolve();
    });
    link(cloudProject("saved"));

    expect(store.current).toBeUndefined();
  });

  test("a save started while a load runs does not link", async () => {
    const store = useCloudProjectStore();
    const load = pendingLoad();
    const tracked = store.trackLoad(async () => {
      await load.promise;
    });
    const link = store.linkLater();
    load.resolve();
    await tracked;
    link(cloudProject("saved"));

    expect(store.current).toBeUndefined();
  });

  test("a save ending after an account change does not link", () => {
    const store = useCloudProjectStore();
    const link = store.linkLater();
    store.forgetAccount();
    link(cloudProject("saved"));

    expect(store.current).toBeUndefined();
  });

  test("two pending links do not both apply", () => {
    const store = useCloudProjectStore();
    const linkFirst = store.linkLater();
    const linkSecond = store.linkLater();
    linkSecond(cloudProject("second"));
    linkFirst(cloudProject("first"));

    expect(store.current).toStrictEqual(cloudProject("second"));
  });

  test("the data is unchanged until a load starts, linking included", async () => {
    const store = useCloudProjectStore();
    const isDataUnchanged = store.dataCheck();
    store.setCurrent(cloudProject("saved"));

    expect(isDataUnchanged()).toBe(true);

    const load = pendingLoad();
    const tracked = store.trackLoad(async () => {
      await load.promise;
    });

    expect(isDataUnchanged()).toBe(false);

    const duringLoad = store.dataCheck();
    load.resolve();
    await tracked;

    expect(isDataUnchanged()).toBe(false);
    expect(duringLoad()).toBe(false);
    expect(store.dataCheck()()).toBe(true);
  });

  test("an account change counts as a data change", () => {
    const store = useCloudProjectStore();
    const isDataUnchanged = store.dataCheck();
    store.forgetAccount();

    expect(isDataUnchanged()).toBe(false);
  });

  test("forgetting the account unlinks, closes the dialog and fails earlier checks", () => {
    const store = useCloudProjectStore();
    store.setCurrent(cloudProject("first"));
    store.dialog = "open";
    const isSameAccount = store.accountCheck();

    expect(isSameAccount()).toBe(true);

    store.forgetAccount();

    expect(store.current).toBeUndefined();
    expect(store.dialog).toBeUndefined();
    expect(isSameAccount()).toBe(false);
    expect(store.accountCheck()()).toBe(true);
  });

  test("is never saved in a project file", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(cloudProject("first"));

    await expect(exportRegisteredStores([store])).resolves.toStrictEqual({});
  });
});

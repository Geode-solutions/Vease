// Third party imports
import { type VueWrapper, flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { Status } from "@ogw_front/utils/status";
import { VListItem } from "vuetify/components";

// Local imports
import type { CloudProject } from "@vease/composables/cloud_projects";
import MenuItems from "@vease/components/CloudProjects/MenuItems.vue";
import { mockAuthComposable } from "@vease_tests/utils/auth_composable_mock";
import { mountWithPlugins } from "@vease_tests/utils";
import { savedVersion } from "@vease_tests/utils/cloud_dialogs_harness";
import { startCloudProjects } from "@vease_tests/utils/cloud_projects_harness";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useInfraStore } from "@ogw_front/stores/infra";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

const OPEN = "openCloudProjectButton";
const SAVE = "saveCloudProjectButton";
const SHARE = "shareCloudProjectButton";

function entries(wrapper: VueWrapper): string[] {
  return wrapper.findAllComponents(VListItem).map((entry) => entry.attributes("data-testid") ?? "");
}

function isEntryDisabled(wrapper: VueWrapper, testId: string): boolean {
  return wrapper.get(`[data-testid='${testId}']`).classes("v-list-item--disabled");
}

describe("the cloud entries of the project menu", () => {
  beforeEach(() => {
    startCloudProjects();
  });

  test("are hidden when signed out", () => {
    mockAuthComposable(false);

    expect(entries(mountWithPlugins(MenuItems))).toStrictEqual([]);
  });

  test("open and save when signed in", () => {
    expect(entries(mountWithPlugins(MenuItems))).toStrictEqual([OPEN, SAVE]);
  });

  test.each<{ level: CloudProject["level"]; expected: string[] }>([
    { level: "reader", expected: [OPEN, SAVE] },
    { level: "editor", expected: [OPEN, SAVE] },
    { level: "owner", expected: [OPEN, SAVE, SHARE] },
  ])("for a project opened as $level", ({ level, expected }) => {
    useCloudProjectStore().setCurrent({ ...savedVersion(2), level });

    expect(entries(mountWithPlugins(MenuItems))).toStrictEqual(expected);
  });

  test("cannot save while the microservices are disconnected", () => {
    useInfraStore().register_microservice({
      $id: "back",
      status: Status.NOT_CONNECTED,
      connect: vi.fn<() => void>(),
    });
    const wrapper = mountWithPlugins(MenuItems);

    expect(isEntryDisabled(wrapper, SAVE)).toBe(true);
    expect(isEntryDisabled(wrapper, OPEN)).toBe(false);
  });

  test.each([OPEN, SAVE, SHARE])("%s is disabled while a save runs", async (entry) => {
    useCloudProjectStore().setCurrent(savedVersion(2));
    const wrapper = mountWithPlugins(MenuItems);

    expect(isEntryDisabled(wrapper, entry)).toBe(false);

    useCloudProjectStore().saving = true;
    await flushPromises();

    expect(isEntryDisabled(wrapper, entry)).toBe(true);
  });

  // The project is only read: saving it asks for a name
  test.each<{ entry: string; level: CloudProject["level"]; dialog: string }>([
    { entry: OPEN, level: "owner", dialog: "open" },
    { entry: SAVE, level: "reader", dialog: "save" },
    { entry: SHARE, level: "owner", dialog: "share" },
  ])("$entry opens the $dialog dialog and closes the menu", async ({ entry, level, dialog }) => {
    const store = useCloudProjectStore();
    store.setCurrent({ ...savedVersion(2), level });
    const wrapper = mountWithPlugins(MenuItems);
    await wrapper.get(`[data-testid='${entry}']`).trigger("click");

    expect(store.dialog).toBe(dialog);
    expect(wrapper.emitted("select")).toHaveLength(1);
  });

  test("shares the open project", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(savedVersion(2));
    store.shared = { ...savedVersion(1), id: "other" };
    const wrapper = mountWithPlugins(MenuItems);
    await wrapper.get(`[data-testid='${SHARE}']`).trigger("click");

    expect(store.shared).toStrictEqual(savedVersion(2));
  });
});

// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";

// Local imports
import {
  COMPANY,
  MINE,
  SHARED,
  mountOpenDialog,
  openDialogWith,
} from "@vease_tests/utils/open_cloud_dialog_harness";
import {
  answerFailure,
  answerLater,
  click,
  feedback,
  find,
  findAll,
  get,
  mountDialog,
  pressEscape,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import OpenDialog from "@vease/components/CloudProjects/OpenDialog.vue";
import { answerJson } from "@vease_tests/utils/cloud_projects_harness";
import { mockOpenProject } from "@vease_tests/utils/open_project_harness";
import type { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import type { useOpenProject } from "@vease/composables/open_project";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/project_blob"), () => ({
  projectBlob: vi.fn<typeof projectBlob>(),
}));

vi.mock(import("@vease/composables/open_project"), () => ({
  useOpenProject: vi.fn<typeof useOpenProject>(),
}));

const NOW = new Date("2026-12-30T10:00:00.000Z");
const FORBIDDEN = 403;

describe("open from cloud dialog", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    startCloudDialogs();
    mockOpenProject();
  });

  afterEach(() => {
    unmountDialogs();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("asks nothing while closed", async () => {
    await mountDialog(OpenDialog);

    expect(sentRoutes()).toStrictEqual([]);
  });

  test("shows who owns each project, when it was saved and its size", async () => {
    await openDialogWith([MINE, SHARED, COMPANY]);

    expect(text("cloudProjectRow")).toContain("Model");
    expect(text("cloudProjectRow")).toContain("owner@example.com · 2 days ago · 2.1 MB");
    expect(get("cloudProjectImport").getAttribute("aria-label")).toBe("Import Model");
  });

  // Two parts, so that a narrow row only shortens the email
  test("keeps the date and the size apart from a long email", async () => {
    const ownerEmail = "a.very.long.address.that.does.not.fit@a.very.long.domain.example";
    await openDialogWith([{ ...MINE, ownerEmail }]);

    expect(text("cloudProjectOwner")).toBe(ownerEmail);
    expect(get("cloudProjectOwner").classList).toContain("text-truncate");
    expect(text("cloudProjectDetails")).toBe("· 2 days ago · 2.1 MB");
  });

  test.each([
    { testId: "cloudProjectName", whole: "Model" },
    { testId: "cloudProjectOwner", whole: "owner@example.com" },
  ])("shows the whole text of $testId on hover", async ({ testId, whole }) => {
    await openDialogWith([MINE]);
    get(testId).dispatchEvent(new MouseEvent("mouseenter"));

    await vi.waitFor(() => {
      const tooltips = [...document.body.querySelectorAll(".v-tooltip .v-overlay__content")];

      expect(tooltips.map(({ textContent }) => textContent)).toContain(whole);
    });
  });

  test.each([
    { tab: "cloudOpenTabOwner", name: "Model" },
    { tab: "cloudOpenTabPerson", name: "Shared model" },
    { tab: "cloudOpenTabCompany", name: "Company model" },
  ])("$tab lists its projects only", async ({ tab, name }) => {
    await openDialogWith([MINE, SHARED, COMPANY]);
    await click(tab);

    expect(findAll("cloudProjectRow")).toHaveLength(1);
    expect(text("cloudProjectRow")).toContain(name);
  });

  test.each([
    { tab: "cloudOpenTabOwner", message: "You have no cloud projects yet" },
    { tab: "cloudOpenTabPerson", message: "No project is shared with you" },
    { tab: "cloudOpenTabCompany", message: "No project is shared with your company" },
  ])("$tab has its own empty message", async ({ tab, message }) => {
    await openDialogWith([]);
    await click(tab);

    expect(text("cloudOpenEmpty")).toBe(message);
  });

  test("a failed list shows its message instead of an empty one", async () => {
    // Not a server error: a GET is sent again after one
    answerFailure(FORBIDDEN, "Please accept the terms of use");
    await mountOpenDialog();

    expect(text("cloudOpenError")).toBe("Please accept the terms of use");
    expect(find("cloudOpenEmpty")).toBeUndefined();
    expect(feedback()).toStrictEqual([]);
  });

  test("lists again each time it opens", async () => {
    await openDialogWith([MINE]);
    await pressEscape();

    expect(useCloudProjectStore().dialog).toBeUndefined();

    answerJson({ projects: [{ ...MINE, name: "Renamed" }] });
    useCloudProjectStore().dialog = "open";
    await flushPromises();

    expect(text("cloudProjectRow")).toContain("Renamed");
  });

  test("a late answer does not replace the one of a newer opening", async () => {
    const answerFirst = answerLater();
    await mountOpenDialog();
    await pressEscape();
    answerJson({ projects: [{ ...MINE, name: "Newer" }] });
    useCloudProjectStore().dialog = "open";
    await flushPromises();
    await answerFirst({ projects: [{ ...MINE, name: "Older" }] });

    expect(text("cloudProjectRow")).toContain("Newer");
  });
});

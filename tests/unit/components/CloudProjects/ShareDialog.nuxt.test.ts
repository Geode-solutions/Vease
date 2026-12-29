// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import {
  CLOUD_VERSION,
  COMPANY,
  NEW_LEVEL,
  PAUL,
  PAUL_LEVEL,
  button,
  chooseLevel,
  field,
  mountShareDialog,
  openShareDialog,
  press,
  sharedWith,
  shownLevel,
  shownNames,
  submitEmail,
  typeEmail,
} from "@vease_tests/utils/share_dialog_harness";
import { PROJECT_ID, answerJson } from "@vease_tests/utils/cloud_projects_harness";
import {
  answerFailure,
  answerUpload,
  click,
  feedback,
  find,
  isDisabled,
  lastBody,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import type { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useSaveCloudProject } from "@vease/composables/save_cloud_project";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/project_blob"), () => ({
  projectBlob: vi.fn<typeof projectBlob>(),
}));

const NOT_FOUND = 404;
const FORBIDDEN = 403;

describe("share dialog", () => {
  beforeEach(() => {
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test("shows who has access now", async () => {
    await openShareDialog(PAUL, COMPANY);

    expect(lastBody()).toStrictEqual({ projectId: PROJECT_ID });
    expect(text("cloudShareOwner")).toBe("owner@example.comOwner");
    expect(shownNames()).toStrictEqual([PAUL.id, "Everyone at example.com"]);
    expect(shownLevel(PAUL_LEVEL)).toBe("Reader");
    expect(shownLevel("Access of Everyone at example.com")).toBe("Editor");
  });

  test("copies the link, shown in full, and says so", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await openShareDialog();
    const link = `${location.origin}/?project=${PROJECT_ID}`;

    expect(text("cloudShareLink")).toBe(link);
    expect(text("cloudShareCopy")).toBe("Copy link");

    await click("cloudShareCopy");

    expect(writeText).toHaveBeenCalledExactlyOnceWith(link);
    expect(text("cloudShareCopy")).toBe("Link copied");
  });

  test("adds a reader by email and empties the field", async () => {
    await openShareDialog();
    await typeEmail(`  ${PAUL.id} `);
    answerJson({ project: sharedWith(PAUL) });
    await submitEmail();

    expect(sentRoutes()).toStrictEqual(["info", "share"]);
    expect(lastBody()).toStrictEqual({ projectId: PROJECT_ID, ...PAUL });
    expect(shownNames()).toStrictEqual([PAUL.id]);
    expect(field("Add someone by email").value).toBe("");
  });

  test("adds an editor when chosen, the next one being a reader again", async () => {
    await openShareDialog();
    await typeEmail(PAUL.id);
    await chooseLevel(NEW_LEVEL, "Editor");
    answerJson({ project: sharedWith({ ...PAUL, level: "editor" }) });
    await click("cloudShareAdd");

    expect(lastBody()).toMatchObject({ level: "editor" });
    expect(shownLevel(NEW_LEVEL)).toBe("Reader");
  });

  test.each(["", "   "])("cannot add an empty email (%j)", async (email) => {
    await openShareDialog();
    await typeEmail(email);
    await submitEmail();

    expect(isDisabled("cloudShareAdd")).toBe(true);
    expect(sentRoutes()).toStrictEqual(["info"]);
  });

  test("changes a level", async () => {
    await openShareDialog(PAUL);
    answerJson({ project: sharedWith({ ...PAUL, level: "editor" }) });
    await chooseLevel(PAUL_LEVEL, "Editor");

    expect(sentRoutes()).toStrictEqual(["info", "share"]);
    expect(lastBody()).toStrictEqual({ projectId: PROJECT_ID, ...PAUL, level: "editor" });
    expect(shownLevel(PAUL_LEVEL)).toBe("Editor");
  });

  test("asks nothing when the same level is chosen", async () => {
    await openShareDialog(PAUL);
    await chooseLevel(PAUL_LEVEL, "Reader");

    expect(sentRoutes()).toStrictEqual(["info"]);
  });

  test("removes a person", async () => {
    await openShareDialog(PAUL, COMPANY);
    answerJson({ project: sharedWith(COMPANY) });
    await press(`Remove ${PAUL.id}`);

    expect(sentRoutes()).toStrictEqual(["info", "unshare"]);
    expect(lastBody()).toStrictEqual({ projectId: PROJECT_ID, kind: PAUL.kind, id: PAUL.id });
    expect(shownNames()).toStrictEqual(["Everyone at example.com"]);
  });

  test("shares with the company of the owner, once", async () => {
    await openShareDialog();

    expect(text("cloudShareCompany")).toBe("Share with everyone at example.com");

    answerJson({ project: sharedWith({ ...COMPANY, level: "reader" }) });
    await click("cloudShareCompany");

    expect(lastBody()).toStrictEqual({ projectId: PROJECT_ID, ...COMPANY, level: "reader" });
    expect(find("cloudShareCompany")).toBeUndefined();
    expect(() => button("Make owner: Everyone at example.com")).toThrow("No button");
  });

  test("offers no company when the API gives none, as for a public email provider", async () => {
    await openShareDialog(PAUL);
    answerJson({ project: { ...sharedWith(), shareableCompany: undefined } });
    await press(`Remove ${PAUL.id}`);

    expect(shownNames()).toStrictEqual([]);
    expect(find("cloudShareCompany")).toBeUndefined();
  });

  test("a save after a share still sends the version that was opened", async () => {
    const store = useCloudProjectStore();
    await openShareDialog();
    await typeEmail(PAUL.id);
    answerJson({ project: sharedWith(PAUL) });
    await submitEmail();

    expect(store.current).toStrictEqual({ ...savedVersion(2), members: [PAUL] });

    answerUpload();
    answerJson({ project: savedVersion(CLOUD_VERSION + 1) });
    await useSaveCloudProject().saveOpenProject();

    expect(lastBody()).toMatchObject({ projectId: PROJECT_ID, baseVersion: 2 });
  });

  test("a deleted project offers only to close", async () => {
    answerFailure(NOT_FOUND, "Project not found");
    await mountShareDialog();

    expect(text("cloudShareRefused")).toBe(
      "This project was deleted, or is no longer shared with you.",
    );
    expect(find("cloudShareForm")).toBeUndefined();
    expect(find("cloudShareLink")).toBeUndefined();

    await click("cloudShareClose");

    expect(useCloudProjectStore().dialog).toBeUndefined();
  });

  test("a project the user no longer owns offers only to close", async () => {
    const ownerEmail = "anna@client.example";
    answerJson({ project: { ...sharedWith(PAUL), level: "editor", via: "person", ownerEmail } });
    await mountShareDialog();

    expect(text("cloudShareRefused")).toBe(
      `This project now belongs to ${ownerEmail}. Only its owner can change who has access.`,
    );
    expect(shownNames()).toStrictEqual([]);
    expect(find("cloudShareForm")).toBeUndefined();
    expect(find("cloudShareClose")).toBeDefined();
  });

  test("a list that cannot be read shows the message of the API", async () => {
    answerFailure(FORBIDDEN, "Please accept the terms of use");
    await mountShareDialog();

    expect(text("cloudShareError")).toBe("Please accept the terms of use");
    expect(find("cloudShareForm")).toBeUndefined();
    expect(find("cloudShareClose")).toBeDefined();
    expect(feedback()).toStrictEqual([]);
  });
});

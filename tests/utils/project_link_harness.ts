// Third party imports
import { type Ref, computed, ref } from "vue";
import { expect, vi } from "vitest";

// Local imports
import {
  PROJECT,
  PROJECT_ID,
  SIGNED_UPLOAD_URL,
  answerFile,
  answerJson,
  startCloudProjects,
} from "@vease_tests/utils/cloud_projects_harness";
import { useAuth } from "@vease/composables/auth";

const LINK = `/?project=${PROJECT_ID}`;
// The file of answerDownload, as it is handed over to be opened
// oxlint-disable-next-line no-unsafe-assignment -- expect.objectContaining() is typed as any by vitest
const LINKED_FILE: File = expect.objectContaining({ name: "Model.vease" });

function visit(newAddress: string): void {
  history.replaceState({ position: 3 }, "", newAddress);
}

function address(): string {
  return `${location.pathname}${location.search}${location.hash}`;
}

// The answers of a download that succeeds
function answerDownload(): void {
  answerJson({ url: SIGNED_UPLOAD_URL, project: PROJECT });
  answerFile("content");
}

/* The page of a link, whose user signs in and out with the returned ref. Requires the test file to
   vi.mock the auth composable */
function startProjectLink(linkAddress: string, isSignedIn: boolean): Ref<boolean> {
  startCloudProjects();
  visit(linkAddress);
  const signedIn = ref(isSignedIn);
  vi.mocked(useAuth, { partial: true, deep: true }).mockReturnValue({
    isUserAuthenticated: computed(() => signedIn.value),
    user: ref({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("token") }),
  });
  return signedIn;
}

export { LINK, LINKED_FILE, address, answerDownload, startProjectLink, visit };

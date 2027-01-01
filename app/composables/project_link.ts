// Third party imports
import { promiseTimeout, until } from "@vueuse/core";
import type { Ref } from "vue";
import { useBackStore } from "@ogw_front/stores/back";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import { isAccessLost } from "@vease/composables/save_cloud_project";
import { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useCloudProjects } from "@vease/composables/cloud_projects";
import { useOpenCloudFile } from "@vease/composables/open_cloud_file";
import { useOpenProject } from "@vease/composables/open_project";

// `<web app>/?project=<id>`, the link of useCloudProjects. Its value never goes in a log or a message
const PROJECT_PARAM = "project";
const PROJECT_ID = /^[A-Za-z0-9]{20}$/u;
const NOT_AVAILABLE = "This project does not exist or is not shared with you.";

function projectParam(): string | undefined {
  return new URLSearchParams(globalThis.location.search).get(PROJECT_PARAM) ?? undefined;
}

function withoutProjectParam(address: string): URL {
  const url = new URL(address, globalThis.location.origin);
  url.searchParams.delete(PROJECT_PARAM);
  return url;
}

/* The router keeps the address of the page in its state, as a path, and writes it in the history
   again when it leaves the page: the parameter would be back with the browser's Back */
function cleanedState(state: unknown): unknown {
  if (
    typeof state !== "object" ||
    state === null ||
    !("current" in state) ||
    typeof state.current !== "string"
  ) {
    return state;
  }
  const { pathname, search, hash } = withoutProjectParam(state.current);
  return { ...state, current: `${pathname}${search}${hash}` };
}

// Keeps the other parameters, the fragment and the rest of the router's history state
function dropProjectParam(): void {
  if (projectParam() !== undefined) {
    const { history, location } = globalThis;
    history.replaceState(cleanedState(history.state), "", withoutProjectParam(location.href));
  }
}

interface ProjectLink {
  isWaiting: () => boolean;
  // The id, once: then the link is gone from the address too
  take: () => string | undefined;
}

// The link the app was opened with. Kept here too: going to the account page to sign in takes it out
// Of the address
function openedLink(): ProjectLink {
  let linkedId = projectParam();

  function take(): string | undefined {
    const id = linkedId;
    linkedId = undefined;
    dropProjectParam();
    return id;
  }

  return { isWaiting: () => linkedId !== undefined, take };
}

async function waitUntilTrue(condition: Ref<boolean>): Promise<void> {
  if (condition.value) {
    return;
  }
  await until(condition).toBe(true);
  // It can be false again at once: a save that fails opens its dialog just after it ends
  await promiseTimeout(0);
  await waitUntilTrue(condition);
}

interface UseProjectLinkReturn {
  // To call each time the user is signed in and the microservices are connected: it opens once
  openLinkedProject: () => Promise<void>;
  // For an app shown without a login, where nothing else asks for it
  askToSignIn: () => void;
}

// To call once, when the app starts
// oxlint-disable-next-line max-lines-per-function
function useProjectLink(): UseProjectLinkReturn {
  const { isUserAuthenticated } = useAuth();
  const infraStore = useInfraStore();
  const backStore = useBackStore();
  const feedbackStore = useFeedbackStore();
  const cloudProjectStore = useCloudProjectStore();
  const { download } = useCloudProjects();
  const { openCloudFile, showOpenFailure } = useOpenCloudFile();
  const { isOpening } = useOpenProject();

  const link = openedLink();
  let isSignInAsked = false;

  /* The project would replace the data that an open cloud dialog, or a running save, is about. It would
     mix with a project being loaded, and drop the save question of one being opened */
  const isIdle = computed(
    () =>
      cloudProjectStore.dialog === undefined &&
      !cloudProjectStore.saving &&
      !cloudProjectStore.loading &&
      !isOpening.value,
  );

  // The requests of the client are silent: the back store counts the download as one, which shows
  // The progress bar of the app
  async function downloadLinked(id: string): ReturnType<typeof download> {
    if (!PROJECT_ID.test(id)) {
      throw new Error(NOT_AVAILABLE);
    }
    backStore.start_request();
    try {
      return await download(id);
    } catch (error) {
      if (isAccessLost(error)) {
        throw new Error(NOT_AVAILABLE, { cause: error });
      }
      throw error;
    } finally {
      backStore.stop_request();
    }
  }

  async function openLinkedProject(): Promise<void> {
    if (!isUserAuthenticated.value || !infraStore.microservices_connected) {
      return;
    }
    const id = link.take();
    if (id === undefined) {
      return;
    }
    // Taken before the download: the project belongs to the account that asked for it
    const isSameAccount = cloudProjectStore.accountCheck();
    let isLoading = false;
    try {
      const { file, project } = await downloadLinked(id);
      await waitUntilTrue(isIdle);
      if (isSameAccount()) {
        isLoading = true;
        await openCloudFile(file, project);
      }
    } catch (error) {
      // A load can have replaced the open data: its failure is told whatever the account is by then
      if (isLoading || isSameAccount()) {
        showOpenFailure(error);
      }
    }
  }

  function askToSignIn(): void {
    if (!link.isWaiting() || isUserAuthenticated.value || isSignInAsked) {
      return;
    }
    isSignInAsked = true;
    feedbackStore.add_warning("Sign in to open the project of your link");
  }

  return { openLinkedProject, askToSignIn };
}

export { useProjectLink };

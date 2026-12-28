// Third party imports
import type { Component } from "vue";
import { flushPromises } from "@vue/test-utils";
import { promiseTimeout } from "@vueuse/core";
import { vi } from "vitest";

// Local imports
import {
  PROJECT,
  UPLOAD,
  answer,
  answerJson,
  fetchMock,
  requests,
  startCloudProjects,
} from "@vease_tests/utils/cloud_projects_harness";
import type { CloudProject } from "@vease/composables/cloud_projects";
import { mountWithPlugins } from "@vease_tests/utils";
import { projectBlob } from "@vease/utils/project_blob";
import { useFeedbackStore } from "@ogw_front/stores/feedback";

const HTTP_CONFLICT = 409;
const CONFLICT_MESSAGE = "This project was changed since you opened it";
const CHANGED_MESSAGE = "The open project changed while it was being saved. Save it again.";
const ACCESS_LOST_MESSAGE = "You can no longer save to this cloud project. Save it as a new one.";

// The dialogs are teleported out of their wrapper, and stay mounted: closed ones have no content
let mounted: (() => void)[] = [];

// Requires the test file to vi.mock the auth composable and the project blob
function startCloudDialogs(): void {
  startCloudProjects();
  vi.mocked(projectBlob).mockReset();
  vi.mocked(projectBlob).mockResolvedValue(new Blob(["project"]));
}

async function mountDialog(component: Component): Promise<void> {
  const wrapper = mountWithPlugins(component, {
    attachTo: document.body,
  });
  mounted.push(() => {
    wrapper.unmount();
  });
  await flushPromises();
}

function unmountDialogs(): void {
  for (const unmount of mounted) {
    unmount();
  }
  mounted = [];
  document.body.innerHTML = "";
}

function findAll(testId: string): HTMLElement[] {
  return [...document.body.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)];
}

function find(testId: string): HTMLElement | undefined {
  return findAll(testId)[0];
}

function get(testId: string): HTMLElement {
  const element = find(testId);
  if (element === undefined) {
    throw new Error(`No ${testId} element`);
  }
  return element;
}

function text(testId: string): string {
  return get(testId).textContent.replaceAll(/\s+/gu, " ").trim();
}

function isDisabled(testId: string): boolean {
  return get(testId).hasAttribute("disabled");
}

/* With a frozen clock, Vue takes the click for one older than the button: it skips the listener once
   a parent has handled the event, as the tab bar of Vuetify does */
async function click(testId: string): Promise<void> {
  if (vi.isFakeTimers()) {
    vi.advanceTimersByTime(1);
  }
  get(testId).click();
  await flushPromises();
}

async function pressEscape(): Promise<void> {
  globalThis.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  await flushPromises();
}

// Vuetify handles it in a timeout, once pressed and released on the backdrop
async function clickOutside(): Promise<void> {
  // The root of the backdrop is the stub of its transition
  const backdrop = document.body.querySelector(".v-overlay__scrim")?.parentElement;
  backdrop?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  backdrop?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await promiseTimeout(0);
  await flushPromises();
}

function savedVersion(version: number): CloudProject {
  return { ...PROJECT, members: [], version };
}

function answerUpload(): void {
  answerJson(UPLOAD);
  answer(new Response(""));
}

function answerFailure(status: number, description: string): void {
  answerJson({ code: status, name: "Error", description }, status);
}

function answerConflict(): void {
  answerFailure(HTTP_CONFLICT, CONFLICT_MESSAGE);
}

// A request the test answers later
function answerLater(): (body: unknown, status?: number) => Promise<void> {
  const { promise, resolve } = Promise.withResolvers<Response>();
  fetchMock.mockReturnValueOnce(promise);
  return async (body, status): Promise<void> => {
    resolve(Response.json(body, { status }));
    await flushPromises();
  };
}

// An export the test ends later
function exportLater(): () => Promise<void> {
  const { promise, resolve } = Promise.withResolvers<Blob>();
  vi.mocked(projectBlob).mockReturnValueOnce(promise);
  return async (): Promise<void> => {
    resolve(new Blob(["project"]));
    await flushPromises();
  };
}

// The routes asked to the API and the storage, in order
function sentRoutes(): (string | undefined)[] {
  return requests().map(({ url }) => new URL(url).pathname.split("/").at(-1));
}

function lastBody(): unknown {
  return requests().at(-1)?.body;
}

function feedback(): { type: string; description: unknown }[] {
  return useFeedbackStore().feedbacks.map(({ type, description }) => ({ type, description }));
}

export {
  ACCESS_LOST_MESSAGE,
  CHANGED_MESSAGE,
  CONFLICT_MESSAGE,
  answerConflict,
  answerFailure,
  answerLater,
  answerUpload,
  click,
  clickOutside,
  exportLater,
  feedback,
  find,
  findAll,
  get,
  isDisabled,
  lastBody,
  mountDialog,
  pressEscape,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
};

// Third party imports
import { flushPromises } from "@vue/test-utils";
import { promiseTimeout } from "@vueuse/core";

// Local imports
import type { CloudProject, Member } from "@vease/composables/cloud_projects";
import { findAll, get, mountDialog, savedVersion } from "@vease_tests/utils/cloud_dialogs_harness";
import ShareDialog from "@vease/components/CloudProjects/ShareDialog.vue";
import { answerJson } from "@vease_tests/utils/cloud_projects_harness";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

const PAUL = { kind: "person", id: "paul@client.example", level: "reader" } as const;
const COMPANY = { kind: "company", id: "example.com", level: "editor" } as const;
const PAUL_LEVEL = `Access of ${PAUL.id}`;
const NEW_LEVEL = "Access of the person to add";

// The version in the cloud, newer than the one opened here
const CLOUD_VERSION = 7;

function sharedWith(...members: Member[]): CloudProject {
  return { ...savedVersion(CLOUD_VERSION), updatedByEmail: "anna@client.example", members };
}

// Opens it on version 2 of the project: the test answers what the cloud has now
async function mountShareDialog(): Promise<void> {
  const store = useCloudProjectStore();
  store.setCurrent(savedVersion(2));
  store.shared = store.current;
  store.dialog = "share";
  await mountDialog(ShareDialog);
}

async function openShareDialog(...members: Member[]): Promise<void> {
  answerJson({ project: sharedWith(...members) });
  await mountShareDialog();
}

function button(label: string): HTMLButtonElement {
  const found = document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  if (found === null) {
    throw new Error(`No button named ${label}`);
  }
  return found;
}

async function press(label: string): Promise<void> {
  button(label).click();
  await flushPromises();
}

// The input of a field, found by the label that names it
function field(label: string): HTMLInputElement {
  const names = [...document.body.querySelectorAll("label")];
  const id = names.find((name) => name.textContent === label && name.id !== "")?.id;
  const input = document.body.querySelector<HTMLInputElement>(`input[aria-labelledby="${id}"]`);
  if (input === null) {
    throw new Error(`No field named ${label}`);
  }
  return input;
}

function shownLevel(label: string): string | undefined {
  return field(label).closest(".v-field")?.querySelector(".v-select__selection")?.textContent;
}

async function chooseLevel(label: string, level: string): Promise<void> {
  field(label)
    .closest(".v-field")
    ?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  await flushPromises();
  const options = [...document.body.querySelectorAll<HTMLElement>("[role='option']")];
  options.find((option) => option.textContent === level)?.click();
  await flushPromises();
}

async function typeEmail(email: string): Promise<void> {
  const input = field("Add someone by email");
  input.value = email;
  input.dispatchEvent(new Event("input"));
  await flushPromises();
}

// What Enter does in the email
async function submitEmail(): Promise<void> {
  get("cloudShareForm").dispatchEvent(new Event("submit", { cancelable: true }));
  await flushPromises();
}

function shownNames(): string[] {
  return findAll("cloudMemberName").map((name) => name.textContent.trim());
}

// Vuetify tells which dialog is on top in a timeout
async function settleDialogs(): Promise<void> {
  await promiseTimeout(0);
  await flushPromises();
}

export {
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
  settleDialogs,
  sharedWith,
  shownLevel,
  shownNames,
  submitEmail,
  typeEmail,
};

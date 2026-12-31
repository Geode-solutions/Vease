// The cloud projects of the demos. Their answers are written here rather than given by the Cloud-API: the videos are
// Public, and would show the projects and the emails of the account
import type { Page, Route } from "@playwright/test";

import { MODEL_PROJECT } from "./scene";
import type { ProjectsInfoResponse } from "@geode/cloud-api/cloud_api_typed_schemas.js";
import { apiStoreBaseUrl } from "@vease_tests/utils/pinia";

type CloudProject = ProjectsInfoResponse["project"];
type Member = NonNullable<CloudProject["members"]>[number];

const STORAGE_URL = "https://storage.example.com/project.vease";
const CONTENT_LENGTH_RANGE = "0,209715200";
// The API and the storage are not on the origin of the app: the browser asks first for what it may send
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT",
  "Access-Control-Allow-Headers": "authorization, content-type, x-goog-content-length-range",
};
const OWNER = "marie@example.com";
const COLLEAGUE = "paul@example.com";
const HOUR_MS = 3_600_000;
const DAY_HOURS = 24;
const MODEL_BYTES = 2_202_010;

function cloudProject(id: string, name: string, hours: number): CloudProject {
  return {
    id,
    name,
    ownerEmail: OWNER,
    version: 1,
    size: MODEL_BYTES,
    updatedAt: new Date(Date.now() - hours * HOUR_MS).toISOString(),
    updatedByEmail: OWNER,
    level: "owner",
    via: "owner",
    members: [],
  };
}

const BASIN = cloudProject("basinmodel0000000001", "Basin model", 2);
const PROJECTS = [
  BASIN,
  cloudProject("faultstudy0000000001", "Fault study", DAY_HOURS),
  cloudProject("geothermal0000000001", "Geothermal site", 3 * DAY_HOURS),
];

async function answerJson(route: Route, body: object): Promise<void> {
  await route.fulfill({ json: body, headers: HEADERS });
}

// Every request about the cloud projects is answered here: none reaches the API nor the storage
async function useDemoCloudProjects(window: Page): Promise<void> {
  const baseUrl = await apiStoreBaseUrl(window);
  let project = BASIN;
  const answers: Record<string, (params: Record<string, string>) => object> = {
    list: () => ({ projects: PROJECTS }),
    info: () => ({ project }),
    download: () => ({ url: STORAGE_URL, project }),
    upload: () => ({
      uploadId: "upload",
      url: STORAGE_URL,
      contentLengthRange: CONTENT_LENGTH_RANGE,
    }),
    create: ({ name = "" }) => {
      project = { ...BASIN, name };
      return { project };
    },
    share: ({ id = "" }) => {
      const member: Member = { kind: "person", id, level: "reader" };
      project = { ...project, members: [member] };
      return { project };
    },
  };
  await window.route(`${baseUrl.replace(/\/$/u, "")}/cloud_api/projects/*`, async (route) => {
    const request = route.request();
    const name = new URL(request.url()).pathname.split("/").at(-1) ?? "";
    const answer = answers[name];
    if (answer === undefined) {
      throw new Error(`The demos have no answer for the cloud projects route "${name}"`);
    }
    // oxlint-disable-next-line no-unsafe-type-assertion -- the parameters of these routes are strings
    const params = (request.postDataJSON() ?? {}) as Record<string, string>;
    await answerJson(route, answer(params));
  });
  await window.route(STORAGE_URL, async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ path: MODEL_PROJECT, headers: HEADERS });
    } else {
      await answerJson(route, {});
    }
  });
}

export { BASIN, COLLEAGUE, useDemoCloudProjects };

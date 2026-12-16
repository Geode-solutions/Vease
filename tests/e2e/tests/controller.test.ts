// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import { expect } from "@playwright/test";

// Local imports
import {
  type AttributeSummary,
  type DataSummary,
  controllerUrl,
  expectOk,
  findPolygonAttribute,
} from "@vease_tests/utils/controller_api";
import { appStoreBaseUrl, hostStoreIds } from "@vease_tests/utils/pinia";
import { test } from "@vease_tests/utils/fixtures";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

// Constants
const __dirname = import.meta.dirname;
const inputFilename = "test.og_psf3d";
const polygonAttributeName = "test_polygon";
const polygonsColor = "#ff0000";
const HTTP_OK = 200;
const SUBSCRIBE_TIMEOUT = 30_000;
const POLL_FAST = 500;
const POLL_MEDIUM = 1000;
const POLL_SLOW = 2000;
const SUBSCRIBE_POLL_INTERVALS = [POLL_FAST, POLL_MEDIUM, POLL_SLOW];
const SETTLE_TIMEOUT = 15_000;

test.use({ suiteId: import.meta.url });

test("controller drives the app", async ({ window }) => {
  // The app server is the page origin on desktop and browser, but the session's Cloud Run instance on cloud
  const baseUrl = await appStoreBaseUrl(window);

  await expect(hostStoreIds(window)).resolves.toContain("app");

  // A 503 means the browser has not subscribed to the command stream yet
  await expect
    .poll(
      async () => {
        const response = await window.request.get(controllerUrl(baseUrl, "data/list"));
        return response.status();
      },
      { timeout: SUBSCRIBE_TIMEOUT, intervals: SUBSCRIBE_POLL_INTERVALS },
    )
    .toBe(HTTP_OK);

  const load = await window.request.post(controllerUrl(baseUrl, "data/load"), {
    multipart: {
      file: {
        name: inputFilename,
        mimeType: "application/octet-stream",
        buffer: fs.readFileSync(path.join(__dirname, "data", inputFilename)),
      },
    },
  });
  // One entry per object of the file: this one holds a single surface
  const loaded = await expectOk<{ data: DataSummary[] }>(load);

  expect(loaded.response.data).toHaveLength(1);

  const [{ id: dataId }] = loaded.response.data;

  const list = await expectOk<{ data: DataSummary[] }>(
    await window.request.get(controllerUrl(baseUrl, "data/list")),
  );

  expect(list.response.data).toHaveLength(1);
  expect(list.response.data[0]?.id).toBe(dataId);

  const details = await expectOk<{ attributes: AttributeSummary[] }>(
    await window.request.get(controllerUrl(baseUrl, "data/details"), { params: { id: dataId } }),
  );
  const attribute = findPolygonAttribute(details.response.attributes, polygonAttributeName);

  await expectOk(
    await window.request.post(controllerUrl(baseUrl, "style/mesh/polygons/color"), {
      data: { ids: [dataId], color: polygonsColor },
    }),
  );
  await expectOk(
    await window.request.post(
      controllerUrl(baseUrl, `style/mesh/polygons/${attribute.location}/attribute`),
      { data: { ids: [dataId], name: attribute.name } },
    ),
  );
  const lookAt = await expectOk<{ camera: { focalPoint: number[] } }>(
    await window.request.post(controllerUrl(baseUrl, "view/look_at"), {
      data: { id: dataId, direction: [0, 0, 1] },
    }),
  );

  expect(lookAt.response.camera.focalPoint).toHaveLength(3);

  await expectOk(
    await window.request.post(controllerUrl(baseUrl, "view/orient"), {
      data: { orientation: "zplus" },
    }),
  );

  await waitForActionSettled(window, SETTLE_TIMEOUT);
});

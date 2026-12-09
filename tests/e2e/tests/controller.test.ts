// Node imports
import {
  type AttributeSummary,
  HTTP_OK,
  appServerBaseUrl,
  controllerUrl,
  expectOk,
  findPolygonAttribute,
} from "@vease_tests/utils/controller_api";
import { expect } from "@playwright/test";

// Third party imports
import fs from "node:fs";

// Local imports
import path from "node:path";
import { test } from "@vease_tests/utils/fixtures";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

// Constants
const __dirname = import.meta.dirname;
const inputFilename = "test.og_psf3d";
const polygonAttributeName = "test_polygon";
const polygonsColor = "#ff0000";
const SUBSCRIBE_TIMEOUT = 30_000;
const POLL_FAST = 500;
const POLL_MEDIUM = 1000;
const POLL_SLOW = 2000;
const SUBSCRIBE_POLL_INTERVALS = [POLL_FAST, POLL_MEDIUM, POLL_SLOW];
const SETTLE_TIMEOUT = 15_000;

interface DataSummary {
  id: string;
  name: string;
}

test.use({ suiteId: import.meta.url });

test("controller drives the app", async ({ window }) => {
  const baseUrl = await appServerBaseUrl(window);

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
  await expectOk(
    await window.request.post(controllerUrl(baseUrl, "view/orient"), {
      data: { orientation: "zplus" },
    }),
  );

  await waitForActionSettled(window, SETTLE_TIMEOUT);
});

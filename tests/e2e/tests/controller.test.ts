// Node imports
import { openAsBlob } from "node:fs";
import path from "node:path";

// Third party imports
import { expect } from "@playwright/test";

// Local imports
import {
  type AttributeSummary,
  type DataSummary,
  controllerGet,
  controllerPost,
  controllerUrl,
  expectOk,
  expectTokenRequired,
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

test("controller drives the app", async ({ mode, window }) => {
  // The app server is the page origin on desktop and browser, but the session's Cloud Run instance on cloud
  const baseUrl = await appStoreBaseUrl(window);

  await expect(hostStoreIds(window)).resolves.toContain("app");

  // A 503 means the browser has not subscribed to the command stream yet
  await expect
    .poll(
      async () => {
        const response = await controllerGet(window, controllerUrl(baseUrl, "data/list"));
        return response.status;
      },
      { timeout: SUBSCRIBE_TIMEOUT, intervals: SUBSCRIBE_POLL_INTERVALS },
    )
    .toBe(HTTP_OK);

  // The same route just answered with the token
  await expectTokenRequired(mode, controllerUrl(baseUrl, "data/list"));

  const form = new FormData();
  form.append(
    "file",
    await openAsBlob(path.join(__dirname, "data", inputFilename), {
      type: "application/octet-stream",
    }),
    inputFilename,
  );
  const load = await controllerPost(window, controllerUrl(baseUrl, "data/load"), form);
  // One entry per object of the file: this one holds a single surface
  const loaded = await expectOk<{ data: DataSummary[] }>(load);

  expect(loaded.response.data).toHaveLength(1);

  const [{ id: dataId }] = loaded.response.data;

  const list = await expectOk<{ data: DataSummary[] }>(
    await controllerGet(window, controllerUrl(baseUrl, "data/list")),
  );

  expect(list.response.data).toHaveLength(1);
  expect(list.response.data[0]?.id).toBe(dataId);

  const details = await expectOk<{ attributes: AttributeSummary[] }>(
    await controllerGet(
      window,
      `${controllerUrl(baseUrl, "data/details")}?${new URLSearchParams({ id: dataId }).toString()}`,
    ),
  );
  const attribute = findPolygonAttribute(details.response.attributes, polygonAttributeName);

  await expectOk(
    await controllerPost(window, controllerUrl(baseUrl, "style/mesh/polygons/color"), {
      ids: [dataId],
      color: polygonsColor,
    }),
  );
  await expectOk(
    await controllerPost(
      window,
      controllerUrl(baseUrl, `style/mesh/polygons/${attribute.location}/attribute`),
      { ids: [dataId], name: attribute.name },
    ),
  );
  const lookAt = await expectOk<{ camera: { focalPoint: number[] } }>(
    await controllerPost(window, controllerUrl(baseUrl, "view/look_at"), {
      id: dataId,
      direction: [0, 0, 1],
    }),
  );

  expect(lookAt.response.camera.focalPoint).toHaveLength(3);

  await expectOk(
    await controllerPost(window, controllerUrl(baseUrl, "view/orient"), { orientation: "zplus" }),
  );

  await waitForActionSettled(window, SETTLE_TIMEOUT);
});

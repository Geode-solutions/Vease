// The data of the demos: the geological model of Pukekohe, New Zealand, and objects made from it. See data/README.md
import path from "node:path";

import type { Page } from "@playwright/test";

import {
  type DataSummary,
  controllerGet,
  controllerPost,
  controllerUrl,
  expectOk,
} from "@vease_tests/utils/controller_api";
import { resetCamera, rotateCamera, setZScaling } from "#ogw_e2e/camera_interaction.js";
import { appStoreBaseUrl } from "@vease_tests/utils/pinia";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";

interface ModelComponent {
  geodeId: string;
  name: string;
  type: string;
}

const DATA = path.join(import.meta.dirname, "data");
// The model is 32 km wide and less than 2 km high
const Z_SCALE = 5;
// From the top view to the layers and the faults
const VIEW_DRAG = { x: -190, y: -300 };
// The colors of the report of the model
const UNIT_COLORS: Record<string, string> = {
  "Volcanic field": "#C82837",
  "Waipapa Group": "#263E64",
  "Te Kuiti Group": "#6E4828",
  "Maui Supergroup": "#DE8C2D",
  "Otahuhu-Takaanini": "#5FAF6E",
  "Takaanini east": "#CDC6A5",
  "Murihiku terrane": "#64A0D7",
};

async function loadDemoData(window: Page, file: string): Promise<void> {
  await loadVeaseTestDatas(window, [file], { inputDataPath: DATA });
}

// Stretches the height, then turns around the data to show its volume
async function showVolume(window: Page): Promise<void> {
  await setZScaling(window, Z_SCALE);
  await resetCamera(window);
  await rotateCamera(window, VIEW_DRAG.x, VIEW_DRAG.y);
}

// Through the controller: in the menus, each of the blocks would take several seconds
async function colorUnits(window: Page, modelName: string): Promise<void> {
  const baseUrl = await appStoreBaseUrl(window);
  const list = await expectOk<{ data: DataSummary[] }>(
    await controllerGet(window, controllerUrl(baseUrl, "data/list")),
  );
  const model = list.response.data.find(({ name }) => name === modelName);
  if (model === undefined) {
    throw new Error(`${modelName} is not loaded`);
  }
  const details = await expectOk<{ components: ModelComponent[] }>(
    await controllerGet(
      window,
      `${controllerUrl(baseUrl, "data/details")}?${new URLSearchParams({ id: model.id }).toString()}`,
    ),
  );
  const blocks = details.response.components.filter(({ type }) => type === "Block");
  for (const [unit, color] of Object.entries(UNIT_COLORS)) {
    // The faults cut a unit in several blocks: "Maui Supergroup 1", "Maui Supergroup 2"...
    const componentIds = blocks
      .filter(({ name }) => name.startsWith(unit))
      .map(({ geodeId }) => geodeId);
    // oxlint-disable no-await-in-loop
    await expectOk(
      await controllerPost(window, controllerUrl(baseUrl, "style/model/blocks/color"), {
        ids: [model.id],
        componentIds,
        color,
      }),
    );
    // oxlint-enable no-await-in-loop
  }
}

export { DATA, colorUnits, loadDemoData, showVolume };

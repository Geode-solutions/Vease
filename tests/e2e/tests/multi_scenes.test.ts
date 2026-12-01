// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import { type Page, expect } from "@playwright/test";

// Local imports
import { addScene, focusScene, getSceneView } from "#ogw_e2e/scenes.js";
import { loadVeaseTestDatas, waitForImportDone } from "@vease_tests/utils/load";
import { test } from "@vease_tests/utils/fixtures";

// Constants
const dataPath = path.join(import.meta.dirname, "data");
const droppedFilename = "test.og_brep";
const importedFilename = "grid.og_rgd3d";
const FIRST_SCENE = 0;
const SECOND_SCENE = 1;
const THIRD_SCENE = 2;
const LOAD_TIMEOUT_MS = 8000;

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

function getTreeRows(window: Page, sceneIndex: number): ReturnType<Page["getByTestId"]> {
  return getSceneView(window, sceneIndex).getByTestId("treeRowWrapper");
}

// A file dragged from the desktop and released over the middle of a scene
async function dropFileOnScene(window: Page, sceneIndex: number, filename: string): Promise<void> {
  const box = await getSceneView(window, sceneIndex).boundingBox();
  if (!box) {
    throw new Error(`Could not get bounding box of scene ${sceneIndex}.`);
  }
  const base64 = fs.readFileSync(path.join(dataPath, filename)).toString("base64");
  await window.evaluate(
    ({ name, content, x, y }) => {
      const bytes = Uint8Array.from(atob(content), (character) => character.codePointAt(0) ?? 0);
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File([bytes], name));
      const target = document.elementFromPoint(x, y) ?? document.body;
      for (const type of ["dragenter", "dragover", "drop"]) {
        target.dispatchEvent(
          new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            dataTransfer,
          }),
        );
      }
    },
    { name: filename, content: base64, x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
}

test("a file dropped on an unlinked scene stays in this scene", async ({ window }) => {
  await addScene(window, "empty");
  await dropFileOnScene(window, SECOND_SCENE, droppedFilename);
  await window.getByTestId("finalizeImportButton").click();
  await waitForImportDone(window, LOAD_TIMEOUT_MS);

  await expect(getTreeRows(window, SECOND_SCENE).first()).toBeAttached();
  await expect(getTreeRows(window, FIRST_SCENE)).toHaveCount(0);
});

test("a file imported in a scene shows in the scenes linked to it", async ({ window }) => {
  await focusScene(window, FIRST_SCENE);
  await addScene(window, "duplicate_linked");
  await loadVeaseTestDatas(window, [importedFilename]);

  await expect(getTreeRows(window, FIRST_SCENE).first()).toBeAttached();
  await expect(getTreeRows(window, THIRD_SCENE).first()).toBeAttached();
});

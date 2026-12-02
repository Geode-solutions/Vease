// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import { type Page, expect } from "@playwright/test";

// Local imports
import { addViewer, focusViewer, getViewerView } from "#ogw_e2e/viewers.js";
import { loadVeaseTestDatas, waitForImportDone } from "@vease_tests/utils/load";
import { test } from "@vease_tests/utils/fixtures";

// Constants
const dataPath = path.join(import.meta.dirname, "data");
const droppedFilename = "test.og_brep";
const importedFilename = "grid.og_rgd3d";
const FIRST_VIEWER = 0;
const SECOND_VIEWER = 1;
const THIRD_VIEWER = 2;
const LOAD_TIMEOUT_MS = 8000;

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

function getTreeRows(window: Page, viewerIndex: number): ReturnType<Page["getByTestId"]> {
  return getViewerView(window, viewerIndex).getByTestId("treeRowWrapper");
}

// Events of a file dragged from the desktop over the middle of a viewer, built once in the page
type DragStage = "dragenter" | "dragover" | "drop";

async function dispatchDragEvent(
  window: Page,
  stage: DragStage,
  file: { name: string; content: string },
  point: { x: number; y: number },
): Promise<void> {
  await window.evaluate(
    ({ stage: type, file: { name, content }, point: { x, y } }) => {
      const bytes = Uint8Array.from(atob(content), (character) => character.codePointAt(0) ?? 0);
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File([bytes], name));
      const target = document.elementFromPoint(x, y) ?? document.body;
      target.dispatchEvent(
        new DragEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
          dataTransfer,
        }),
      );
    },
    { stage, file, point },
  );
}

// The drag overlay covers the viewers once the drag has entered: the drop happens over it, as for a real user
async function dropFileOnViewer(window: Page, viewerIndex: number, filename: string): Promise<void> {
  const box = await getViewerView(window, viewerIndex).boundingBox();
  if (!box) {
    throw new Error(`Could not get bounding box of viewer ${viewerIndex}.`);
  }
  const content = fs.readFileSync(path.join(dataPath, filename)).toString("base64");
  const file = { name: filename, content };
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await dispatchDragEvent(window, "dragenter", file, point);
  await window.locator(".drag-overlay").waitFor({ state: "visible" });
  await dispatchDragEvent(window, "dragover", file, point);
  await dispatchDragEvent(window, "drop", file, point);
}

test("a file dropped on an unlinked viewer stays in this viewer", async ({ window }) => {
  await addViewer(window, "duplicate");
  await dropFileOnViewer(window, SECOND_VIEWER, droppedFilename);
  await window.getByTestId("finalizeImportButton").click();
  await waitForImportDone(window, LOAD_TIMEOUT_MS);

  await expect(getTreeRows(window, SECOND_VIEWER).first()).toBeAttached();
  await expect(getTreeRows(window, FIRST_VIEWER)).toHaveCount(0);
});

test("a file imported in a viewer shows in the viewers linked to it", async ({ window }) => {
  await focusViewer(window, FIRST_VIEWER);
  await addViewer(window, "duplicate_linked");
  await loadVeaseTestDatas(window, [importedFilename]);

  await expect(getTreeRows(window, FIRST_VIEWER).first()).toBeAttached();
  await expect(getTreeRows(window, THIRD_VIEWER).first()).toBeAttached();
});

// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import type { Page } from "@playwright/test";

// Local imports
import { getViewerView } from "#ogw_e2e/viewers.js";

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
async function dropFileOnViewer(
  window: Page,
  viewerIndex: number,
  filePath: string,
): Promise<void> {
  const box = await getViewerView(window, viewerIndex).boundingBox();
  if (!box) {
    throw new Error(`Could not get bounding box of viewer ${viewerIndex}.`);
  }
  const content = fs.readFileSync(filePath).toString("base64");
  const file = { name: path.basename(filePath), content };
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await dispatchDragEvent(window, "dragenter", file, point);
  await window.locator(".drag-overlay").waitFor({ state: "visible" });
  await dispatchDragEvent(window, "dragover", file, point);
  await dispatchDragEvent(window, "drop", file, point);
}

export { dropFileOnViewer, getTreeRows };

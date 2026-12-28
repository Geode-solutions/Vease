import { type Locator, expect } from "@playwright/test";

import { type DemoTools, demo } from "@vease_demos/demo";
import {
  MODEL,
  MODEL_AREA,
  READING_MS,
  RESULT_MS,
  openPanel,
  prepareModel,
} from "@vease_demos/scene";

async function choose(
  { window, camera, hand }: DemoTools,
  select: Locator,
  option: string,
): Promise<void> {
  await hand.click(select);
  const item = window.getByRole("option", { name: option, exact: true });
  await item.waitFor();
  await camera.settle();
  // The whole list is shown, then scrolled when it is longer than its menu
  const list = window.locator(".v-overlay--active .v-list").filter({ has: item });
  await camera.reveal(list);
  await hand.scroll(list, item);
  await hand.click(item);
  await camera.settle();
  await expect(select).toContainText(option);
}

demo("viewerTools.thresholdFilter", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const [panel, button] = await openPanel(tools, "thresholdFilterButton");
    await choose(tools, window.getByTestId("thresholdDatasetSelect"), MODEL.name);
    await choose(
      tools,
      window.getByTestId("thresholdAttributeTypeSelect"),
      "Block polyhedron attribute",
    );
    await choose(tools, window.getByTestId("thresholdAttributeSelect"), "test_polyhedron");
    await camera.focus(panel, button, MODEL_AREA);
    const minimum = panel.getByTestId("attributeMinInput").locator("input");
    const maximum = panel.getByTestId("attributeMaxInput").locator("input");
    const middle = (Number(await minimum.inputValue()) + Number(await maximum.inputValue())) / 2;
    await hand.type(minimum, String(Math.round(middle)));
    await camera.hold(READING_MS);
    await window.keyboard.press("Enter");
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});

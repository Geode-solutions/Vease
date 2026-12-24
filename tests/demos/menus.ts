// Closing the menus while a demo is prepared
import type { Page } from "@playwright/test";

import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

// An empty part of the 3D view, where the hand hides nothing and highlights no object
const AWAY = { x: 1550, y: 260 };

// With a click in the view: Escape would give the focus back to the button of the menu, and leave its tooltip open
async function clickAway(window: Page): Promise<void> {
  await window.mouse.click(AWAY.x, AWAY.y);
  await waitForActionSettled(window);
}

export { AWAY, clickAway };

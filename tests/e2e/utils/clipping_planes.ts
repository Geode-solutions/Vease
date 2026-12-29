// Third party imports
import { type Page, expect } from "@playwright/test";

async function expectFirstPlaneOrigin(window: Page, [x, y, z]: readonly number[]): Promise<void> {
  const inputs = window
    .getByTestId("planeCard")
    .first()
    .getByTestId("planeOriginInput")
    .locator("input");

  await expect(inputs.nth(0)).toHaveValue(String(x));
  await expect(inputs.nth(1)).toHaveValue(String(y));
  await expect(inputs.nth(2)).toHaveValue(String(z));
}

export { expectFirstPlaneOrigin };

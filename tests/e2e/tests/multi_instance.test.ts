// Third party imports
import { expect } from "@playwright/test";

// Local imports
import {
  closeSecond,
  createSecondInstance,
  expectOnlyGeodeObjectType,
  getSecondWindow,
  openSecondApp,
} from "@vease_tests/utils/second_instance";
import {
  polygonalSurfaceGeodeObjectType,
  triangulatedSurfaceGeodeObjectType,
} from "#ogw_e2e/constants.js";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { test } from "@vease_tests/utils/fixtures";

// A user opening Vease twice: a second desktop app, or a second browser tab on the same app
test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

const secondInstance = createSecondInstance();

// Each cloud tab would start its own remote instance
test.skip(({ mode }) => mode === "CLOUD", "A second cloud instance is not tested");

test.afterAll(async () => {
  await closeSecond(secondInstance);
});

test("first instance loads a mesh", async ({ window }) => {
  await loadVeaseTestDatas(window, ["test.og_tsf3d"]);

  await expect(window.getByTestId("mainObjectTree")).toBeVisible();
});

test("second instance starts and loads its own mesh", async ({ mode, window }) => {
  const secondWindow = await openSecondApp(mode, window, secondInstance);
  secondInstance.window = secondWindow;
  await loadVeaseTestDatas(secondWindow, ["test.og_psf3d"]);
  await expectOnlyGeodeObjectType(
    secondWindow,
    polygonalSurfaceGeodeObjectType,
    triangulatedSurfaceGeodeObjectType,
  );
  // The first instance keeps its own project untouched
  await expectOnlyGeodeObjectType(
    window,
    triangulatedSurfaceGeodeObjectType,
    polygonalSurfaceGeodeObjectType,
  );
});

test("first instance still works while the second one runs", async ({ window }) => {
  await loadVeaseTestDatas(window, ["test.og_tsf3d"]);
  await expectOnlyGeodeObjectType(
    window,
    triangulatedSurfaceGeodeObjectType,
    polygonalSurfaceGeodeObjectType,
  );
  await expectOnlyGeodeObjectType(
    getSecondWindow(secondInstance),
    polygonalSurfaceGeodeObjectType,
    triangulatedSurfaceGeodeObjectType,
  );
});

test("closing the second instance keeps the first one working", async ({ window }) => {
  await closeSecond(secondInstance);
  await loadVeaseTestDatas(window, ["test.og_tsf3d"]);
  await expectOnlyGeodeObjectType(
    window,
    triangulatedSurfaceGeodeObjectType,
    polygonalSurfaceGeodeObjectType,
  );
});

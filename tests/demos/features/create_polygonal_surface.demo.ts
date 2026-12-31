import { MODEL, MODEL_AREA, RESULT_MS, createByPicking, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const POINTS = [
  { x: 760, y: 660 },
  { x: 860, y: 500 },
  { x: 1150, y: 440 },
  { x: 1180, y: 570 },
];

demo("create.polygonalSurface", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await createByPicking(tools, "PolygonalSurface", POINTS);
    // The surface lies on the side of the model, which hides it
    const modelRow = window
      .getByTestId("mainObjectTree")
      .getByTestId("treeRowWrapper")
      .filter({ hasText: MODEL.type });
    await camera.wide();
    await hand.click(modelRow.getByTestId("visibleObjectEyeButton"));
    await camera.settle();
    await camera.focus(MODEL_AREA);
    await camera.hold(RESULT_MS);
  },
});

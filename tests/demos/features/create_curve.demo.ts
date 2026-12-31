import { createByPicking, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

// On the plain, where the relief hides nothing
const POINTS = [
  { x: 650, y: 610 },
  { x: 770, y: 530 },
  { x: 900, y: 480 },
  { x: 1030, y: 430 },
  { x: 1150, y: 370 },
];

demo("create.curve", {
  prepare: prepareModel,
  play: async (tools) => {
    await createByPicking(tools, "Curve", POINTS);
  },
});

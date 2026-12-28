import { createByPicking, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const POINTS = [
  { x: 640, y: 840 },
  { x: 800, y: 740 },
  { x: 960, y: 690 },
  { x: 1120, y: 590 },
  { x: 1250, y: 640 },
];

demo("create.curve", {
  prepare: prepareModel,
  play: async (tools) => {
    await createByPicking(tools, "Curve", POINTS);
  },
});

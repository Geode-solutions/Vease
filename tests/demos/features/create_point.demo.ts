import { createByPicking, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const POINTS = [
  { x: 760, y: 660 },
  { x: 960, y: 590 },
  { x: 1160, y: 540 },
];

demo("create.point", {
  prepare: prepareModel,
  play: async (tools) => {
    await createByPicking(tools, "Point", POINTS);
  },
});

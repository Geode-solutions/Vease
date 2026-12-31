import { createByPicking, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const POINTS = [
  { x: 700, y: 790 },
  { x: 900, y: 700 },
  { x: 1130, y: 590 },
];

demo("create.point", {
  prepare: prepareModel,
  play: async (tools) => {
    await createByPicking(tools, "Point", POINTS);
  },
});

import { GRID, clickInTable, openTableOverView, prepareObjects } from "@vease_demos/objects";
import { demo } from "@vease_demos/demo";

demo("dataManager.isolate", {
  prepare: async (window) => {
    await prepareObjects(window);
    await openTableOverView(window);
  },
  play: async (tools) => {
    await clickInTable(tools, GRID.type, "isolateDataButton");
  },
});

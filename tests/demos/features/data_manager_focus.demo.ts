import { SOLID, clickInTable, openTableOverView, prepareObjects } from "@vease_demos/objects";
import { demo } from "@vease_demos/demo";

demo("dataManager.focus", {
  prepare: async (window) => {
    await prepareObjects(window);
    await openTableOverView(window);
  },
  play: async (tools) => {
    await clickInTable(tools, SOLID.type, "focusDataButton");
  },
});

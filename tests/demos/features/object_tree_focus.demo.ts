import { READING_MS, RESULT_MS } from "@vease_demos/scene";
import { SOLID, objectRow, prepareObjects } from "@vease_demos/objects";
import { AWAY } from "@vease_demos/menus";
import { demo } from "@vease_demos/demo";

demo("objectTree.focus", {
  prepare: prepareObjects,
  play: async ({ window, camera, hand }) => {
    const row = await objectRow(window, SOLID);
    await camera.hold(READING_MS);
    await camera.focus(row);
    await hand.click(row.getByTestId("focusObjectButton"));
    await camera.settle();
    await camera.wide();
    await hand.moveTo(AWAY);
    await camera.hold(RESULT_MS);
  },
});

import { prepareViewers, turnViewer } from "@vease_demos/viewers";
import { READING_MS } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { getSyncBridges } from "#ogw_e2e/viewers.js";

demo("viewers.link", {
  prepare: async (window) => {
    await prepareViewers(window, 3);
  },
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const bridge = getSyncBridges(window).first();
    await camera.hold(READING_MS);
    await camera.focus(bridge);
    await hand.click(bridge);
    await camera.settle();
    await camera.wide();
    await turnViewer(tools, 0);
  },
});

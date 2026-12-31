import { CENTER, SURFACE, chooseIn, chooseStyle, prepareMesh } from "@vease_demos/coloring";
import { READING_MS, RESULT_MS, openSettings } from "@vease_demos/scene";
import { DATA } from "@vease_demos/data";
import { demo } from "@vease_demos/demo";
import path from "node:path";

const IMAGE = path.join(DATA, "geological_map.png");

demo("dataStyle.coloring.textures", {
  prepare: async (window) => {
    await prepareMesh(window, SURFACE);
  },
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const settings = await openSettings(tools, CENTER, SURFACE.menu);
    await chooseStyle(tools, settings, "Textures");
    await chooseIn(tools, settings.getByTestId("textureNameSelector"), "geological_map");
    await camera.hold(READING_MS);
    // The file dialog belongs to the system: it does not show in the video
    const fileChooserOpened = window.waitForEvent("filechooser");
    await hand.click(settings.locator(".v-badge").getByRole("button").first());
    const fileChooser = await fileChooserOpened;
    await fileChooser.setFiles(IMAGE);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});

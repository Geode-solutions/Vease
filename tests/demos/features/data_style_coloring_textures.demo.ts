import { CENTER, SURFACE, chooseIn, chooseStyle, prepareMesh } from "@vease_demos/coloring";
import { READING_MS, RESULT_MS, openSettings } from "@vease_demos/scene";
import { createRequire } from "node:module";
import { demo } from "@vease_demos/demo";
import path from "node:path";

const IMAGE = path.join(
  path.dirname(createRequire(import.meta.url).resolve("@geode/opengeodeweb-front/package.json")),
  "tests/browser/data/test_texture.png",
);

demo("dataStyle.coloring.textures", {
  prepare: async (window) => {
    await prepareMesh(window, SURFACE);
  },
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const settings = await openSettings(tools, CENTER, SURFACE.menu);
    await chooseStyle(tools, settings, "Textures");
    await chooseIn(tools, settings.getByTestId("textureNameSelector"), "test_texture");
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

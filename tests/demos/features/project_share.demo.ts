import { BASIN, COLLEAGUE, useDemoCloudProjects } from "@vease_demos/cloud";
import { READING_MS, RESULT_MS, clickToolbar } from "@vease_demos/scene";
import { clickAway } from "@vease_demos/menus";
import { demo } from "@vease_demos/demo";
import { openFromCloud } from "@vease_tests/utils/cloud_projects";

const ADDING_MS = 400;

demo("project.share", {
  signedIn: true,
  // Only the owner of the open cloud project can share it
  prepare: async (window) => {
    await useDemoCloudProjects(window);
    await openFromCloud(window, BASIN.name);
    await clickAway(window);
  },
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "projectMenuButton");
    const item = window.getByTestId("shareCloudProjectButton");
    await item.waitFor();
    await camera.hold(READING_MS);
    await hand.click(item);
    const email = window.getByTestId("cloudShareForm").getByRole("textbox").first();
    await email.waitFor();
    // The demos run on a local address
    await window.getByTestId("cloudShareLink").evaluate((link, id) => {
      link.textContent = `https://vease.geode-solutions.com/?project=${id}`;
    }, BASIN.id);
    await camera.settle();
    await camera.focus(window.getByRole("dialog"));
    await camera.hold(READING_MS);
    await hand.type(email, COLLEAGUE);
    await hand.click(window.getByTestId("cloudShareAdd"));
    await camera.timelapse(ADDING_MS, async () => {
      await window.getByTestId("cloudMemberName").waitFor();
    });
    await camera.hold(READING_MS);
    const copyButton = window.getByTestId("cloudShareCopy");
    await hand.click(copyButton);
    await copyButton.filter({ hasText: "Link copied" }).waitFor();
    await camera.hold(RESULT_MS);
  },
});

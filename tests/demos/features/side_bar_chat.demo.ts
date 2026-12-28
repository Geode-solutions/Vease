import { READING_MS, RESULT_MS, prepareModel } from "@vease_demos/scene";
import type { DemoLanguage } from "@vease_demos/demo_files";
import { demo } from "@vease_demos/demo";
import { expect } from "@playwright/test";
import { openFromSideBar } from "@vease_demos/objects";

const FEATURE = "viewerTools.gridScale";
const ANSWER_TIMEOUT_MS = 60_000;
// The answer in the video, whatever the time the model took
const ANSWER_MS = 2500;

// Asks where a button is: the assistant makes it stand out, rather than open its video over the app. This one is above
// The chat, which hides the last ones of the toolbar
function question(language: DemoLanguage): string {
  return language === "fr"
    ? "Où est le bouton de la grille graduée ?"
    : "Where is the button of the grid scale?";
}

demo("sideBar.chat", {
  signedIn: true,
  prepare: prepareModel,
  play: async (tools) => {
    const { window, language, camera, hand } = tools;
    await openFromSideBar(tools, "chatNavButton", window.getByTestId("chatEmptyState"));
    await camera.focus(window.locator(".resizable-pip"));
    const field = window.locator(".chat-input input");
    await hand.type(field, question(language));
    await camera.hold(READING_MS);

    const highlighted = window.locator(`[data-feature="${FEATURE}"][class*="highlighted"]`);
    await camera.timelapse(ANSWER_MS, async () => {
      await window.keyboard.press("Enter");
      await expect(highlighted).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });
      // Enabled again once the answer is complete
      await expect(field).toBeEnabled({ timeout: ANSWER_TIMEOUT_MS });
    });
    await expect(window.getByTestId("chatError")).toBeHidden();
    await camera.hold(RESULT_MS);

    await camera.wide();
    await camera.hold(READING_MS);
    await hand.click(window.getByTestId("gridScaleButton"));
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});

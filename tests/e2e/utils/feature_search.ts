// Third party imports
import type { JSHandle, Page } from "@playwright/test";

// Local imports
import { closeAllMenus, closeFeedbackSnackbar } from "#ogw_e2e/app_interaction.js";
import { storeInPage, translateInPage } from "./pinia";

interface AppFeature {
  id: string;
  name: string;
}

// What the tests use of the features store
interface FeaturesStore {
  features: { id: string; repeated?: boolean; text?: { name: string } }[];
  highlighted: string | undefined;
  hasDot: (id: string) => boolean;
  setDotMode: (mode: "viewed" | "off") => void;
}

const OPENING_TIMEOUT_MS = 5000;

async function featuresStore(window: Page): Promise<JSHandle<FeaturesStore>> {
  const store = await storeInPage<FeaturesStore>(window, "features");
  return store;
}

// Every feature of the app, whatever brings it: a button found at build, or a create tool
async function appFeatures(window: Page): Promise<AppFeature[]> {
  const store = await featuresStore(window);
  const features = await store.evaluate((inPage) =>
    inPage.features.map(({ id, text }) => ({ id, name: text?.name })),
  );
  const names = await translateInPage(
    window,
    features.map(({ id }) => `features.${id}.name`),
  );
  return features.map(({ id, name }, index) => ({ id, name: name ?? names[index] ?? id }));
}

// Each feature then has a dot until it is opened
async function showFeatureDots(window: Page): Promise<void> {
  const store = await featuresStore(window);
  await store.evaluate((inPage) => {
    inPage.setDotMode("viewed");
  });
}

// A dot, a highlight or a message would be on the screenshot of the test
async function hideFeatureMarks(window: Page): Promise<void> {
  const store = await featuresStore(window);
  await store.evaluate((inPage) => {
    inPage.setDotMode("off");
    inPage.highlighted = undefined;
  });
  await closeAllMenus(window);
  await closeFeedbackSnackbar(window);
}

async function chooseInSearch(window: Page, { id, name }: AppFeature): Promise<void> {
  await window.getByTestId("featureSearch").locator("input").fill(name);
  await window.getByTestId(`featureSearchResult-${id}`).click();
}

// The dot of a feature goes away once its button is clicked or its panel is open. Otherwise its button stands out, or
// The way to it, for the user to choose an object, a row or a viewer
async function isOpenOrShown(window: Page, { id }: AppFeature): Promise<boolean> {
  const store = await featuresStore(window);
  try {
    await window.waitForFunction(
      ([inPage, feature]) => {
        // A button on each row never has a dot
        const canHaveDot = inPage.features.some(
          (item) => item.id === feature && item.repeated !== true,
        );
        return inPage.highlighted === feature || (canHaveDot && !inPage.hasDot(feature));
      },
      [store, id] as const,
      { timeout: OPENING_TIMEOUT_MS },
    );
    return true;
  } catch {
    return false;
  }
}

// The features that the search neither opens nor shows
async function deadEnds(window: Page, features: AppFeature[]): Promise<AppFeature[]> {
  const found: AppFeature[] = [];
  // One after the other: each one may change the page
  // oxlint-disable no-await-in-loop
  for (const feature of features) {
    await chooseInSearch(window, feature);
    if (!(await isOpenOrShown(window, feature))) {
      found.push(feature);
    }
    await window.keyboard.press("Escape");
  }
  // oxlint-enable no-await-in-loop
  return found;
}

export { appFeatures, chooseInSearch, deadEnds, hideFeatureMarks, showFeatureDots };
export type { AppFeature };

import { APP_FEATURES, toolFeature } from "@vease/utils/app_features";
import { getActivePinia, setActivePinia } from "pinia";
import { markRaw, nextTick } from "vue";
import FeatureSearch from "@vease/components/Layout/FeatureSearch.vue";
import { flushPromises } from "@vue/test-utils";
import { mountWithPlugins } from "@vease_tests/utils";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

type Wrapper = ReturnType<typeof mountWithPlugins>;

const FRENCH = "fr";
const RESULT_PREFIX = "featureSearchResult-";
const EXTENSION_PATH = "/extensions/faults";
const EXTENSION_TOOL = {
  id: "Fault",
  title: "Fault",
  description: "Draws a fault.",
  keywords: ["fracture"],
  translations: { [FRENCH]: { title: "Faille" } },
  component: markRaw({ template: "<div />" }),
};
const VEASE_TOOL = { id: "Curve", component: markRaw({ template: "<div />" }) };

// The features of the app, as plugins/features.client.ts registers them
function registerAppFeatures(): void {
  const featuresStore = useFeaturesStore();
  const userInterfaceStore = useUserInterfaceStore();
  userInterfaceStore.registerToolComponent(VEASE_TOOL);
  featuresStore.register(APP_FEATURES);
  featuresStore.register(() => userInterfaceStore.activeTools.map((tool) => toolFeature(tool)));
}

// The languages load with the stores of the Nuxt app: the test goes back to its own ones
async function mountSearch(): Promise<Wrapper> {
  const pinia = getActivePinia();
  const wrapper = mountWithPlugins(FeatureSearch, { attachTo: document.body });
  await flushPromises();
  setActivePinia(pinia);
  return wrapper;
}

async function searchFor(wrapper: Wrapper, query: string): Promise<void> {
  const field = wrapper.find("input");
  field.element.focus();
  const pinia = getActivePinia();
  await field.setValue(query);
  await nextTick();
  setActivePinia(pinia);
}

function resultIds(wrapper: Wrapper): string[] {
  return wrapper
    .findAll(`[data-testid^='${RESULT_PREFIX}']`)
    .map((result) => (result.attributes("data-testid") ?? "").replace(RESULT_PREFIX, ""));
}

export {
  EXTENSION_PATH,
  EXTENSION_TOOL,
  RESULT_PREFIX,
  mountSearch,
  registerAppFeatures,
  resultIds,
  searchFor,
};

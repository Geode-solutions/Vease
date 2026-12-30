// Reports the features that have no demo when the dev server starts: the unit tests would fail later
import type { FoundFeatures } from "@geode/opengeodeweb-front/modules/features/index.ts";
import { consola } from "consola";
import { defineNuxtModule } from "nuxt/kit";
import { demoFeatures } from "@vease_tests/demos/demo_files";

function warnAboutDemos({ features }: FoundFeatures): void {
  const recorded = new Set(demoFeatures());
  const missing = features.map(({ id }) => id).filter((id) => !recorded.has(id));
  if (missing.length > 0) {
    consola.warn(`Features without a demo in tests/demos/features:\n${missing.join("\n")}`);
  }
}

// Nuxt requires the default export of a module
// oxlint-disable-next-line import/no-default-export
export default defineNuxtModule({
  meta: { name: "missing_demos" },
  setup(_options, nuxt) {
    if (nuxt.options.dev) {
      nuxt.hook("features:found", warnAboutDemos);
    }
  },
});

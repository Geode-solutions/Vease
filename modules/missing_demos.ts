// Reports the features that have no demo when the dev server starts: the unit tests would fail later
import { defineNuxtModule, importModule, resolveAlias } from "nuxt/kit";
import type { FoundFeatures } from "@geode/opengeodeweb-front/modules/features/index.ts";
import { consola } from "consola";
import type { demoFeatures as findDemos } from "@vease_tests/demos/demo_files";

function warnAboutDemos({ features }: FoundFeatures, demos: string[]): void {
  const recorded = new Set(demos);
  const missing = features.map(({ id }) => id).filter((id) => !recorded.has(id));
  if (missing.length > 0) {
    consola.warn(`Features without a demo in tests/demos/features:\n${missing.join("\n")}`);
  }
}

// Nuxt requires the default export of a module
// oxlint-disable-next-line import/no-default-export
export default defineNuxtModule({
  meta: { name: "missing_demos" },
  async setup(_options, nuxt) {
    if (nuxt.options.dev) {
      // The Docker image is built without the tests
      const { demoFeatures } = await importModule<{ demoFeatures: typeof findDemos }>(
        resolveAlias("@vease_tests/demos/demo_files.ts"),
      );
      nuxt.hook("features:found", (found) => {
        warnAboutDemos(found, demoFeatures());
      });
    }
  },
});

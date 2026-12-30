// The videos of public/features that exist, in `#build/feature_videos`: a new feature has none until its demo is
// Recorded, and the chat must not offer to play it
import { addTemplate, defineNuxtModule } from "nuxt/kit";
import fs from "node:fs";
import path from "node:path";

const VIDEOS_DIRECTORY = "public/features";

// Nuxt requires the default export of a module
// oxlint-disable-next-line import/no-default-export
export default defineNuxtModule({
  meta: { name: "feature_videos" },
  setup() {
    const directory = path.resolve(import.meta.dirname, "..", VIDEOS_DIRECTORY);
    const files = fs.globSync("*.webm", { cwd: directory }).toSorted();
    addTemplate({
      filename: "feature_videos.ts",
      write: true,
      getContents:
        () => `// Written by the module "feature_videos" of Vease, from ${VIDEOS_DIRECTORY}
export const VIDEO_FILES: string[] = ${JSON.stringify(files, undefined, 2)};
`,
    });
  },
});

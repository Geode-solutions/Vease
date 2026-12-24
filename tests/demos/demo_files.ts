// The demos and the files they record
import fs from "node:fs";
import path from "node:path";

const FEATURES_DIRECTORY = path.resolve(import.meta.dirname, "features");
const DEMO_EXTENSION = ".demo.ts";
const LANGUAGES = ["en", "fr"] as const;
const THEMES = ["light", "dark"] as const;

type DemoLanguage = (typeof LANGUAGES)[number];
type DemoTheme = (typeof THEMES)[number];

type DemoName = string;
type VideoFile = string;

// Clipping_planes.demo.ts records the feature "clippingPlanes"
function demoNames(): DemoName[] {
  return fs
    .readdirSync(FEATURES_DIRECTORY)
    .filter((file) => file.endsWith(DEMO_EXTENSION))
    .map((file) =>
      path
        .basename(file, DEMO_EXTENSION)
        .replaceAll(/_(?<letter>\w)/gu, (_, letter: string) => letter.toUpperCase()),
    );
}

function demoVideos(): VideoFile[] {
  return demoNames().flatMap((name) =>
    LANGUAGES.flatMap((language) => THEMES.map((theme) => `${name}.${language}.${theme}.webm`)),
  );
}

export { LANGUAGES, THEMES, demoNames, demoVideos };
export type { DemoLanguage, DemoName, DemoTheme, VideoFile };

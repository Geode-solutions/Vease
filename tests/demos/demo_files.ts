// The demos and the files they record
import fs from "node:fs";
import path from "node:path";

const FEATURES_DIRECTORY = path.resolve(import.meta.dirname, "features");
const DEMO_EXTENSION = ".demo.ts";
const LANGUAGES = ["en", "fr"] as const;
const THEMES = ["light", "dark"] as const;

type DemoLanguage = (typeof LANGUAGES)[number];
type DemoTheme = (typeof THEMES)[number];

// The id of a feature
type DemoFeature = string;
type VideoFile = string;

// Project_export.demo.ts has the demo of the feature "project.export"
function demoFile(feature: DemoFeature): string {
  const name = feature
    .replaceAll(".", "_")
    .replaceAll(/[A-Z]/gu, (letter) => `_${letter.toLowerCase()}`);
  return `${name}${DEMO_EXTENSION}`;
}

function demoFiles(): string[] {
  return fs.readdirSync(FEATURES_DIRECTORY).filter((file) => file.endsWith(DEMO_EXTENSION));
}

// The features that have a demo: demo("project.export", ...)
function demoFeatures(): DemoFeature[] {
  return demoFiles().flatMap((file) =>
    [
      ...fs
        .readFileSync(path.join(FEATURES_DIRECTORY, file), "utf8")
        .matchAll(/^demo\("(?<feature>[^"]+)"/gmu),
    ].map((match) => match.groups?.feature ?? ""),
  );
}

function demoVideos(): VideoFile[] {
  return demoFeatures().flatMap((feature) =>
    LANGUAGES.flatMap((language) => THEMES.map((theme) => `${feature}.${language}.${theme}.webm`)),
  );
}

export { LANGUAGES, THEMES, demoFeatures, demoFile, demoFiles, demoVideos };
export type { DemoFeature, DemoLanguage, DemoTheme, VideoFile };

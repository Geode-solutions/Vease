// Compares the videos just recorded with the ones of the previous release, and prepares the next set.
// `node tests/demos/compare.ts <previous videos> <recorded videos> <output> [threshold in %]` writes in the output:
// - features/: a video for each demo, the previous one when its demo failed
// - changes/: the images before and after of each video over the threshold
// - report.txt: what to check, empty when there is nothing
import fs from "node:fs";
import path from "node:path";

import { type VideoFile, demoVideos } from "./demo_files.ts";
import { compareVideos, saveChange } from "./frames.ts";
import { report } from "./report.ts";

const DEFAULT_THRESHOLD = 5;

const [previous = "", recorded = "", output = "", threshold = String(DEFAULT_THRESHOLD)] =
  process.argv.slice(2);
const features = path.join(output, "features");
const changes = path.join(output, "changes");
fs.mkdirSync(features, { recursive: true });
fs.mkdirSync(changes, { recursive: true });

const added: VideoFile[] = [];
const failed: VideoFile[] = [];
const changed: { video: VideoFile; percent: number }[] = [];

for (const video of demoVideos()) {
  const before = path.join(previous, video);
  const after = path.join(recorded, video);
  const isKnown = fs.existsSync(before);
  if (!fs.existsSync(after)) {
    failed.push(video);
    if (isKnown) {
      fs.copyFileSync(before, path.join(features, video));
    }
    continue;
  }
  fs.copyFileSync(after, path.join(features, video));
  if (!isKnown) {
    added.push(video);
    continue;
  }
  const change = compareVideos(before, after);
  if (change.percent > Number(threshold)) {
    changed.push({ video, percent: change.percent });
    saveChange(before, after, change, path.join(changes, `${path.basename(video, ".webm")}.png`));
  }
}

fs.writeFileSync(path.join(output, "report.txt"), report({ added, failed, changed }));

import type { VideoFile } from "./demo_files.ts";

interface VideoChanges {
  // Without a previous video
  added: VideoFile[];
  // Not recorded: the previous video is kept
  failed: VideoFile[];
  changed: { video: VideoFile; percent: number }[];
}

function section(title: string, lines: string[]): string[] {
  if (lines.length === 0) {
    return [];
  }
  return [`${title}\n${lines.map((line) => `• ${line}`).join("\n")}`];
}

// The message for Slack, the biggest changes first. Empty when nothing has to be checked
function report({ added, failed, changed }: VideoChanges): string {
  const biggestFirst = changed.toSorted((left, right) => right.percent - left.percent);
  return [
    ...section(
      "*Demo videos that changed*",
      biggestFirst.map(({ video, percent }) => `${video}: ${percent.toFixed(1)}%`),
    ),
    ...section("*New demo videos*", added),
    ...section("*Demos that failed* (the previous video is kept)", failed),
  ].join("\n\n");
}

export { report };

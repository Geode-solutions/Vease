// Turns a recorded page and its shots into the final video: the zooms are applied here, not in the app
import { execFileSync } from "node:child_process";

import {
  FEATURE_VIDEO_HEIGHT,
  FEATURE_VIDEO_WIDTH,
} from "@geode/opengeodeweb-front/shared/feature_video.js";
import { type Frame, type Shot, type Timelapse, WIDE } from "./camera";

const FPS = 25;
// Zoompan rounds its position to a pixel of its input: a larger input hides the steps
const SUPERSAMPLED_WIDTH = 2880;
// Milliseconds, and less than a pixel of the supersampled frame
const TIME_DIGITS = 3;
const FRAME_DIGITS = 6;

// The value of a side of the frame over time: each shot eases from the previous frame to its own
function track(shots: Shot[], key: keyof Frame): string {
  let expression = String(WIDE[key]);
  let previous: Frame = WIDE;
  for (const shot of shots) {
    const progress = `clip((it-${shot.start.toFixed(TIME_DIGITS)})/${shot.duration},0,1)`;
    const eased = `(1-cos(PI*${progress}))/2`;
    expression += `+(${(shot[key] - previous[key]).toFixed(FRAME_DIGITS)})*${eased}`;
    previous = shot;
  }
  return expression;
}

// The time in the video of a time of the recording
function videoTime(time: number, timelapses: Timelapse[]): number {
  let removed = 0;
  for (const { start, end, duration } of timelapses) {
    removed += (1 - duration / (end - start)) * Math.min(Math.max(time - start, 0), end - start);
  }
  return time - removed;
}

// The same as videoTime, for the setpts filter
function retime(timelapses: Timelapse[]): string {
  const removed = timelapses.map(
    ({ start, end, duration }) =>
      `-${(1 - duration / (end - start)).toFixed(FRAME_DIGITS)}*clip(T-${start.toFixed(TIME_DIGITS)},0,${(end - start).toFixed(TIME_DIGITS)})`,
  );
  return `setpts='(T${removed.join("")})/TB'`;
}

interface Edit {
  shots: Shot[];
  timelapses: Timelapse[];
}

function montage(input: string, output: string, { shots: recordedShots, timelapses }: Edit): void {
  const shots = recordedShots.map((shot) => ({
    ...shot,
    start: videoTime(shot.start, timelapses),
  }));
  const zoompan = [
    `z='1/(${track(shots, "size")})'`,
    `x='iw*(${track(shots, "x")})'`,
    `y='ih*(${track(shots, "y")})'`,
    "d=1",
    `s=${FEATURE_VIDEO_WIDTH}x${FEATURE_VIDEO_HEIGHT}`,
    `fps=${FPS}`,
  ].join(":");
  const filters = [
    retime(timelapses),
    `fps=${FPS}`,
    `scale=${SUPERSAMPLED_WIDTH}:-2:flags=bicubic`,
    `zoompan=${zoompan}`,
  ].join(",");
  const encoding = "-an -c:v libvpx-vp9 -b:v 0 -crf 32 -row-mt 1 -cpu-used 5".split(" ");
  execFileSync(
    "ffmpeg",
    ["-loglevel", "error", "-y", "-i", input, "-vf", filters, ...encoding, output],
    { stdio: "inherit" },
  );
}

export { montage };

// The images of a video, to compare two versions of it. The pace changes from one recording to the next: an image is
// Compared with the one that looks the most like it in the other video, not with the one at the same time
import { execFileSync } from "node:child_process";

const CHANNELS = 3;
const WIDTH = 240;
const HEIGHT = 135;
const IMAGE_BYTES = WIDTH * HEIGHT * CHANNELS;
// More images of the previous video, for each new image to find its own among them
const BEFORE_FPS = 5;
const AFTER_FPS = 2;
// Out of 255: under it, the difference comes from the video compression or from the rendering of the machine
const CHANNEL_TOLERANCE = 40;
const PERCENT = 100;
const MAX_VIDEO_BYTES = 1_000_000_000;

type VideoPath = string;

// One image, its pixels as red, green and blue bytes
type Pixels = Uint8Array;

interface FramesChange {
  // Average over the images of the new video
  percent: number;
  // The image that changed the most, and the closest one in the previous video
  worst: { before: number; after: number };
}

interface Change {
  percent: number;
  // In seconds
  worst: { before: number; after: number };
}

function frames(video: VideoPath, fps: number): Pixels[] {
  const filter = `fps=${fps},scale=${WIDTH}:${HEIGHT}:flags=area`;
  const pixels = execFileSync(
    "ffmpeg",
    ["-v", "error", "-i", video, "-vf", filter, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
    { maxBuffer: MAX_VIDEO_BYTES },
  );
  const images: Pixels[] = [];
  for (let start = 0; start < pixels.length; start += IMAGE_BYTES) {
    images.push(pixels.subarray(start, start + IMAGE_BYTES));
  }
  return images;
}

// The percentage of the pixels that changed between two images of the same size
function difference(before: Pixels, after: Pixels): number {
  let changed = 0;
  for (let pixel = 0; pixel < after.length; pixel += CHANNELS) {
    for (let channel = pixel; channel < pixel + CHANNELS; channel += 1) {
      if (Math.abs((before[channel] ?? 0) - (after[channel] ?? 0)) > CHANNEL_TOLERANCE) {
        changed += 1;
        break;
      }
    }
  }
  return (changed * CHANNELS * PERCENT) / after.length;
}

function closest(images: Pixels[], image: Pixels): { index: number; percent: number } {
  let best = { index: 0, percent: PERCENT };
  for (const [index, candidate] of images.entries()) {
    const percent = difference(candidate, image);
    if (percent < best.percent) {
      best = { index, percent };
    }
  }
  return best;
}

function compareFrames(before: Pixels[], after: Pixels[]): FramesChange {
  let total = 0;
  let highest = -1;
  let worst = { before: 0, after: 0 };
  for (const [index, image] of after.entries()) {
    const match = closest(before, image);
    total += match.percent;
    if (match.percent > highest) {
      highest = match.percent;
      worst = { before: match.index, after: index };
    }
  }
  return { percent: total / after.length, worst };
}

function compareVideos(before: VideoPath, after: VideoPath): Change {
  const { percent, worst } = compareFrames(frames(before, BEFORE_FPS), frames(after, AFTER_FPS));
  return {
    percent,
    worst: { before: worst.before / BEFORE_FPS, after: worst.after / AFTER_FPS },
  };
}

// Both images side by side: before, then after
function saveChange(
  before: VideoPath,
  after: VideoPath,
  { worst }: Change,
  image: VideoPath,
): void {
  const beforeInput = ["-ss", String(worst.before), "-i", before];
  const afterInput = ["-ss", String(worst.after), "-i", after];
  const output = ["-filter_complex", "hstack", "-frames:v", "1", image];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...beforeInput, ...afterInput, ...output]);
}

export { compareFrames, compareVideos, difference, saveChange };
export type { Change, VideoPath };

import { compareFrames, difference } from "@vease_tests/demos/frames";
import { describe, expect, test, vi } from "vitest";
import { demoVideos } from "@vease_tests/demos/demo_files";
import { report } from "@vease_tests/demos/report";

vi.setConfig({ testTimeout: 10_000 });

const NOISE = 10;
const WHITE = 255;
const QUARTER = 25;

// An image of gray pixels
function image(...pixels: number[]): Uint8Array {
  return Uint8Array.from(pixels.flatMap((gray) => [gray, gray, gray]));
}

describe("the comparison of the demo videos", () => {
  test("counts the pixels that changed, without the noise of the compression", () => {
    expect(difference(image(0, 0, 0, 0), image(0, NOISE, WHITE, 0))).toBe(QUARTER);
  });

  test("a video played at another pace did not change", () => {
    const start = image(0, 0);
    const end = image(WHITE, WHITE);

    expect(compareFrames([start, end], [start, start, start, end]).percent).toBe(0);
  });

  test("gives the average change, and the image that changed the most", () => {
    const start = image(0, 0);
    const end = image(WHITE, WHITE);
    const newPanel = image(WHITE, 0);

    expect(compareFrames([start, end], [start, newPanel])).toStrictEqual({
      percent: QUARTER,
      worst: { before: 0, after: 1 },
    });
  });

  test("each demo has a video per language and theme", () => {
    expect(demoVideos()).toContain("viewerTools.clippingPlanes.en.light.webm");
    expect(demoVideos()).toContain("viewerTools.clippingPlanes.fr.dark.webm");
  });

  test("reports the changes, the new videos and the failures apart", () => {
    const text = report({
      added: ["ruler.light.webm"],
      failed: ["import.dark.webm"],
      changed: [
        { video: "small.light.webm", percent: 6 },
        { video: "big.light.webm", percent: 42.25 },
      ],
    });

    expect(text).toBe(
      [
        "*Demo videos that changed*\n• big.light.webm: 42.3%\n• small.light.webm: 6.0%",
        "*New demo videos*\n• ruler.light.webm",
        "*Demos that failed* (the previous video is kept)\n• import.dark.webm",
      ].join("\n\n"),
    );
  });

  test("says nothing when nothing has to be checked", () => {
    expect(report({ added: [], failed: [], changed: [] })).toBe("");
  });
});

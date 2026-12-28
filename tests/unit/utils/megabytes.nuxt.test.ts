import { describe, expect, test, vi } from "vitest";
import { fileSize } from "@vease/utils/megabytes";

vi.setConfig({ testTimeout: 10_000 });

describe("the size of a file", () => {
  test.each([
    { bytes: 2_202_010, size: "2.1 MB" },
    { bytes: 209_715_200, size: "200.0 MB" },
    // Never 0.0 MB, which would look empty
    { bytes: 4, size: "0.1 MB" },
  ])("of $bytes bytes is $size", ({ bytes, size }) => {
    expect(fileSize(bytes)).toBe(size);
  });
});

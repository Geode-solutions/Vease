// Third party imports
import type { CssColor, Index } from "@ogw_front/types/ui";
import type { ColorRGBA } from "@geode/opengeodeweb-viewer/schema_types";

const RGB_START = 1;
const CHANNEL_LENGTH = 2;
const HEX_RADIX = 16;
const BYTE_MAX = 255;
const RGB_HEX_LENGTH = 7;

function hexChannel(hex: CssColor, index: Index): number {
  const start = RGB_START + index * CHANNEL_LENGTH;
  return Number.parseInt(hex.slice(start, start + CHANNEL_LENGTH), HEX_RADIX);
}

function hexToRgba(hex: CssColor): ColorRGBA {
  const alpha = hex.length === RGB_HEX_LENGTH ? 1 : hexChannel(hex, 3) / BYTE_MAX;
  return { red: hexChannel(hex, 0), green: hexChannel(hex, 1), blue: hexChannel(hex, 2), alpha };
}

function hexByte(value: number): string {
  return Math.round(value).toString(HEX_RADIX).padStart(CHANNEL_LENGTH, "0");
}

function isColorRGBA(value: unknown): value is ColorRGBA {
  return (
    typeof value === "object" &&
    value !== null &&
    "red" in value &&
    "green" in value &&
    "blue" in value &&
    "alpha" in value &&
    typeof value.red === "number" &&
    typeof value.green === "number" &&
    typeof value.blue === "number" &&
    typeof value.alpha === "number"
  );
}

// "#rrggbb", with "aa" appended only for a color that is not opaque
function rgbaToHex({ red, green, blue, alpha }: ColorRGBA): string {
  const rgb = `#${hexByte(red)}${hexByte(green)}${hexByte(blue)}`;
  if (alpha >= 1) {
    return rgb;
  }
  return `${rgb}${hexByte(alpha * BYTE_MAX)}`;
}

export { hexToRgba, isColorRGBA, rgbaToHex };

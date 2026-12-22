import { describe, expect, test, vi } from "vitest";
import { styleSummary } from "@vease/utils/controller/style_summary";

vi.setConfig({ testTimeout: 10_000 });

const RED = { red: 215, green: 66, blue: 66, alpha: 1 };
const GLASS = { red: 20, green: 20, blue: 20, alpha: 0.25 };

function storedStyle(): object {
  return {
    data_id: "mesh-1",
    viewer_id: "viewer_1",
    edges: { visibility: true, width: 1, coloring: { active: "constant", constant: GLASS } },
    polygons: {
      coloring: {
        constant: RED,
        textures: [{ texture_name: "photo", id: "texture-1" }],
        vertex: {
          name: "depth",
          item: 0,
          storedConfigs: {
            depth: {
              lastItem: 0,
              0: { minimum: 0, maximum: 1, colorMap: "Rainbow Uniform", no_data_color: RED },
            },
          },
        },
      },
    },
  };
}

describe("the style summary of the controller API", () => {
  test("gives hex colors and the names of the route params, without the stored ids", () => {
    expect(styleSummary(storedStyle())).toStrictEqual({
      edges: {
        visibility: true,
        width: 1,
        coloring: { active: "constant", constant: "#14141440" },
      },
      polygons: {
        coloring: {
          constant: "#d74242",
          textures: [{ textureName: "photo", id: "texture-1" }],
          vertex: {
            name: "depth",
            item: 0,
            storedConfigs: {
              depth: {
                lastItem: 0,
                0: { minimum: 0, maximum: 1, colormap: "Rainbow Uniform", noDataColor: "#d74242" },
              },
            },
          },
        },
      },
    });
  });

  test("leaves the stored style untouched", () => {
    const style = storedStyle();

    styleSummary(style);

    expect(style).toStrictEqual(storedStyle());
  });

  test("never renames an attribute, even one named like a stored key", () => {
    const style = {
      points: {
        coloring: {
          vertex: { storedConfigs: { colorMap: { lastItem: 0 }, timeSteps: { lastItem: 1 } } },
        },
      },
      timeSteps: { series: { no_data_color: 1 } },
    };

    expect(styleSummary(style)).toStrictEqual(style);
  });
});

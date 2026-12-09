// Third party imports
import {
  MODEL_ID,
  OTHER_SURFACE_ID,
  SOLID_ID,
  SURFACE_ID,
} from "@vease_tests/unit/server/mcp/utils/style_fixtures";
import { routeCall } from "@vease_tests/utils/mcp_style_harness";

// Local imports
import { describe, expect, test, vi } from "vitest";
import { mergeCalls } from "@vease_server/mcp/utils/style_plan_common";

vi.setConfig({ testTimeout: 10_000 });

describe("the merge of route calls", () => {
  test("merges the same change on several data into one call carrying every id", () => {
    expect(
      mergeCalls([
        routeCall("mesh/polygons/color", [SURFACE_ID], { color: "#ff8800" }),
        routeCall("mesh/polygons/color", [OTHER_SURFACE_ID], { color: "#ff8800" }),
        routeCall("mesh/polygons/color", [SOLID_ID], { color: "#ff8800" }),
      ]),
    ).toStrictEqual([
      routeCall("mesh/polygons/color", [SURFACE_ID, OTHER_SURFACE_ID, SOLID_ID], {
        color: "#ff8800",
      }),
    ]);
  });

  test("keeps different values and routes apart, in their first order", () => {
    const calls = [
      routeCall("mesh/polygons/visibility", [SURFACE_ID], { visibility: true }),
      routeCall("mesh/polygons/color", [SURFACE_ID], { color: "#d74242" }),
      routeCall("mesh/polygons/visibility", [OTHER_SURFACE_ID], { visibility: true }),
      routeCall("mesh/polygons/color", [OTHER_SURFACE_ID], { color: "#42d7d7" }),
      routeCall("mesh/visibility", [SOLID_ID], { visibility: true }),
    ];

    expect(mergeCalls(calls)).toStrictEqual([
      routeCall("mesh/polygons/visibility", [SURFACE_ID, OTHER_SURFACE_ID], { visibility: true }),
      routeCall("mesh/polygons/color", [SURFACE_ID], { color: "#d74242" }),
      routeCall("mesh/polygons/color", [OTHER_SURFACE_ID], { color: "#42d7d7" }),
      routeCall("mesh/visibility", [SOLID_ID], { visibility: true }),
    ]);
  });

  test("merges params that only differ by keys left undefined", () => {
    expect(
      mergeCalls([
        routeCall("model/surfaces/visibility", [MODEL_ID], {
          componentIds: undefined,
          visibility: false,
        }),
        routeCall("model/surfaces/visibility", [SOLID_ID], { visibility: false }),
      ]),
    ).toHaveLength(1);
  });

  test("leaves the given calls untouched", () => {
    const first = routeCall("mesh/color", [SURFACE_ID], { color: "#ff8800" });

    mergeCalls([first, routeCall("mesh/color", [OTHER_SURFACE_ID], { color: "#ff8800" })]);

    expect(first.ids).toStrictEqual([SURFACE_ID]);
  });
});

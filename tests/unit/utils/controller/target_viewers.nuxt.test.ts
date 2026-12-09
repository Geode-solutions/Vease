import { type ViewerId, useViewersStore } from "@ogw_front/stores/viewers";
import { describe, expect, test, vi } from "vitest";
import { splitViewer, targetViewer } from "@vease/utils/controller/target_viewers";

function openViewers(...ids: ViewerId[]): void {
  useViewersStore().viewers = ids.map((id) => ({ id, name: id, view_id: `view_${id}` }));
}

vi.setConfig({ testTimeout: 10_000 });

describe("the viewer targeting of the controller", () => {
  test("targets the first open viewer by default", () => {
    openViewers("viewer_1", "viewer_2");

    expect(targetViewer(undefined)).toBe("viewer_1");

    openViewers("viewer_2");

    expect(targetViewer(undefined)).toBe("viewer_2");
  });

  test("targets the named viewer", () => {
    openViewers("viewer_1", "viewer_2");

    expect(targetViewer("viewer_2")).toBe("viewer_2");
  });

  test("rejects an unknown viewer", () => {
    openViewers("viewer_1", "viewer_2");

    expect(() => targetViewer("viewer_9")).toThrow(
      'Unknown viewer "viewer_9"; open viewers: viewer_1, viewer_2',
    );
  });

  test("splits the viewer off the params", () => {
    expect(splitViewer({ ids: ["a"], viewerId: "viewer_2" })).toStrictEqual({
      viewerId: "viewer_2",
      params: { ids: ["a"] },
    });
  });
});

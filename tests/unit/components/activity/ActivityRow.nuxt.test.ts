import { beforeEach, describe, expect, test, vi } from "vitest";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import type { ActivityEntry } from "@ogw_front/stores/activity";
import ActivityRow from "@vease/components/activity/ActivityRow.vue";
import { flushPromises } from "@vue/test-utils";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

const failedViewerRequest: ActivityEntry = {
  id: 1,
  source: "viewer",
  kind: "ws",
  route: "opengeodeweb_viewer.mesh.register",
  status: "error",
  started_at: 0,
  params: '{"id":"123","viewer_id":"viewer_1"}',
  viewer_id: "viewer_1",
  error: "Data not found",
};

function mountRow(entry: ActivityEntry, expanded = false): ReturnType<typeof mountWithPlugins> {
  return mountWithPlugins(ActivityRow, { props: { entry, expanded } });
}

describe("activity row component", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("a viewer request shows its viewer name", () => {
    useViewersStore().viewers = [{ id: "viewer_1", name: "Viewer 1", view_id: "1" }];
    const wrapper = mountRow(failedViewerRequest);

    expect(wrapper.find("[data-testid='activityViewer']").text()).toBe("Viewer 1");
  });

  test("a closed viewer shows its id", () => {
    const wrapper = mountRow(failedViewerRequest);

    expect(wrapper.find("[data-testid='activityViewer']").text()).toBe("viewer_1");
  });

  test("a request without a viewer has no viewer badge", () => {
    const { viewer_id: _viewer, ...backRequest } = failedViewerRequest;
    const wrapper = mountRow({ ...backRequest, source: "back" });

    expect(wrapper.find("[data-testid='activityViewer']").exists()).toBe(false);
  });

  test.each([
    ["activityCopyRequest", "opengeodeweb_viewer.mesh.register"],
    ["activityCopyParams", '{"id":"123","viewer_id":"viewer_1"}'],
    ["activityCopyError", "Data not found"],
  ])("%s copies its text", async (testId, text) => {
    const writeText = vi.fn<(copied: string) => Promise<void>>().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const wrapper = mountRow(failedViewerRequest, true);
    // The clipboard permission is asked when the button is mounted
    await flushPromises();
    await wrapper.find(`[data-testid='${testId}']`).trigger("click");

    expect(writeText).toHaveBeenCalledWith(text);
    expect(wrapper.emitted("toggle")).toBeUndefined();
  });

  test("a request without params or error still unfolds, to copy it", async () => {
    const { params: _params, error: _error, ...request } = failedViewerRequest;
    const wrapper = mountRow({ ...request, status: "success" });

    await wrapper.find("[data-testid='activityRow']").trigger("click");

    expect(wrapper.emitted("toggle")).toHaveLength(1);
  });

  test("selecting text in a row does not fold it", async () => {
    const wrapper = mountRow(failedViewerRequest);
    const selected = document.createElement("span");
    selected.textContent = "mesh";
    document.body.append(selected);
    document.getSelection()?.selectAllChildren(selected);

    await wrapper.find("[data-testid='activityRow']").trigger("click");

    expect(wrapper.emitted("toggle")).toBeUndefined();
    document.getSelection()?.removeAllRanges();
    selected.remove();
  });

  test("a click without selection unfolds the row", async () => {
    const wrapper = mountRow(failedViewerRequest);

    await wrapper.find("[data-testid='activityRow']").trigger("click");

    expect(wrapper.emitted("toggle")).toHaveLength(1);
  });

  test("a folded row does not ask for the clipboard", () => {
    const query = vi.spyOn(navigator.permissions, "query");
    mountRow(failedViewerRequest);

    expect(query).not.toHaveBeenCalled();
    query.mockRestore();
  });
});

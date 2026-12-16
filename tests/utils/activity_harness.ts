// Local imports
import type { mountWithPlugins } from "@vease_tests/utils";
import { useActivityStore } from "@ogw_front/stores/activity";

// One finished back request, one failed viewer request, one back request still running
function fillActivity(): void {
  const activityStore = useActivityStore();
  const done = activityStore.start_request({
    source: "back",
    kind: "http",
    route: "opengeodeweb_back/upload_file",
  });
  activityStore.finish_request(done, { status: "success" });
  const failed = activityStore.start_request({
    source: "viewer",
    kind: "ws",
    route: "opengeodeweb_viewer.mesh.register",
    params: { id: "123", viewer_id: "viewer_1" },
  });
  activityStore.finish_request(failed, { status: "error", error: "Data not found" });
  activityStore.start_request({
    source: "back",
    kind: "http",
    route: "opengeodeweb_back/save_viewable_file",
  });
}

// A second viewer request, to another viewer
function fillSecondViewer(): void {
  useActivityStore().log({
    source: "viewer",
    kind: "ws",
    route: "opengeodeweb_viewer.viewer.render",
    params: { viewer_id: "viewer_2" },
    status: "success",
  });
}

function rowTexts(wrapper: ReturnType<typeof mountWithPlugins>): string[] {
  return wrapper.findAll("[data-testid='activityRow']").map((row) => row.text());
}

export { fillActivity, fillSecondViewer, rowTexts };

import { useViewersStore } from "@ogw_front/stores/viewers";

// The controller handlers only run while a viewer is open, so the tests list one by default
function openViewer(): void {
  useViewersStore().viewers = [{ id: "viewer_1", name: "Viewer 1", view_id: "view_1" }];
}

export { openViewer };

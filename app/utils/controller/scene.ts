import { type SceneId, useScenesStore } from "@ogw_front/stores/scenes";

// A controller request names no scene: it acts on the scene last used. A command reads it once, at its start, and passes the id on
function controllerSceneId(): SceneId {
  return useScenesStore().lastUsedSceneId;
}

export { controllerSceneId };

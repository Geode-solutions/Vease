import { type SceneId, useScenesStore } from "@ogw_front/stores/scenes";

// A controller request names no scene: it acts on the scene last used, read once per call and passed explicitly
function controllerSceneId(): SceneId {
  return useScenesStore().lastUsedSceneId;
}

export { controllerSceneId };

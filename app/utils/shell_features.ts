// The features of Vease outside of the 3D view: its side bar, the project menu and the data manager. Their texts are
// In the locale files, under `features.<id>`
import type { Feature } from "@ogw_front/types/features";

const DATA_MANAGER_GROUP = "dataManager";
const DATA_MANAGER_PAGE = "/data_manager";

const SHELL_FEATURES: Feature[] = [
  { id: "project.import", icon: "ph-download-simple" },
  { id: "project.export", icon: "ph-upload-simple" },
  { id: "sideBar.dataManager", icon: "ph-database" },
  { id: "sideBar.extensions", icon: "ph-puzzle-piece" },
  { id: "sideBar.chat", icon: "ph-chat" },
  { id: "sideBar.activity", icon: "ph-pulse" },
  { id: "dataManager.visibility", icon: "ph-fill ph-eye" },
  { id: "dataManager.pictureInPicture", icon: "ph-picture-in-picture" },
  { id: "dataManager.focus", icon: "ph-target", repeated: true },
  { id: "dataManager.isolate", icon: "ph-funnel-simple", repeated: true },
];

export { DATA_MANAGER_GROUP, DATA_MANAGER_PAGE, SHELL_FEATURES };

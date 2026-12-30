// The part of the contract about the tools and the tabs. Like contract.ts, it only imports types
import type { Description, IconName, Title } from "@ogw_front/types/ui";
import type { Component } from "vue";
import type { GeodeObjectType } from "@geode/opengeodeweb-microservice/data_types";
import type { TranslationCode } from "@ogw_shared/languages";

// A tool of the create tools panel, by the id its definition declares
type ToolId = string;

// A tab of the data manager, by the id its definition declares
type DataManagerTabId = string;

interface ToolTexts {
  title?: Title;
  summary?: Description;
  description?: Description;
  keywords?: string[];
}

interface ExtensionTool {
  id: ToolId;
  component: Component;
  title?: Title;
  // What it creates, in one sentence: the description by default
  summary?: Description;
  // How to use it, shown by the info button of the tool
  description?: Description;
  // "icon": iconSource is an icon of the app icon set (ph-...), "svg": the url of an svg image
  iconType?: string;
  iconSource?: IconName;
  // The data types the tool opens from the object tree: the tool is shown with the id of the
  // Opened data as its dataId prop. Every tool component receives dataId, undefined unless the
  // Tool was opened from the object tree, so only the tools that declare opens need to read it
  opens?: GeodeObjectType[];
  // Everyday words that find the tool in the search of Vease
  keywords?: string[];
  // The texts above are in English: their translations, by language
  translations?: Partial<Record<TranslationCode, ToolTexts>>;
}

interface ExtensionTab {
  id: DataManagerTabId;
  component: Component;
  title?: Title;
  icon?: IconName;
}

export type { DataManagerTabId, ExtensionTab, ExtensionTool, ToolId };

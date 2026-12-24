// What Vease and its extensions agree on. Extensions import this file: it only imports types, none of Vease
import type {
  BackSchemas,
  ExtensionMicroservice,
  RequestCallbacks,
  RequestSchema,
} from "./contract_requests";
import type { Component, MaybeRefOrGetter, Ref } from "vue";
import type { DataItem, NewDataItem } from "@ogw_front/stores/data";
import type { Description, IconName, Title } from "@ogw_front/types/ui";
import type { SchemaDefinition, TableName } from "@ogw_internal/database/types";
import type { Bounds } from "@ogw_front/types/geometry";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { GeodeObjectType } from "@geode/opengeodeweb-microservice/data_types";
import type { LegacyDataId } from "@ogw_front/utils/legacy_data_id";
import type { ModelComponentRecord } from "@ogw_internal/database/tables/model_components";
import type { ModelComponentRelationRecord } from "@ogw_internal/database/tables/model_components_relation";
import type { ModelId } from "@ogw_front/types/identifiers";
import type { RegisterableStore } from "@ogw_front/stores/app";
import type { Status } from "@ogw_front/utils/status";
import type { Table } from "dexie";

// The only version of the extensions Vease accepts: any change of ExtensionAPI changes it
const API_VERSION = "2.0.0";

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
  translations?: Partial<Record<"fr", ToolTexts>>;
}

interface ExtensionTab {
  id: DataManagerTabId;
  component: Component;
  title?: Title;
  icon?: IconName;
}

// A data as the back-end sends it, or as a project saves it
type ImportedItem = LegacyDataId<NewDataItem> | NewDataItem;

interface ExtensionAPI {
  readonly apiVersion: string;
  readonly app: {
    readonly mode: string;
    readonly domainName: string;
    readonly microserviceDomainName: string;
  };
  readonly tools: {
    register: (tool: ExtensionTool) => void;
    open: () => void;
    close: () => void;
  };
  readonly tabs: { register: (tab: ExtensionTab) => void };
  readonly data: {
    // Reactive
    readonly items: readonly DataItem[];
    get: (dataId: DataId) => Promise<DataItem | undefined>;
    // Shows the data in every viewer. A data already imported is left as is, and an import in progress is waited
    // For: the tool that asks for a data and the back event of its creation can both import it
    // It is then converted to the CRS of the project, without keeping the extension waiting
    import: (item: ImportedItem) => Promise<DataId>;
    update: (dataId: DataId, changes: Partial<DataItem> & Record<string, unknown>) => Promise<void>;
    // From the data, every viewer and their trees together
    remove: (dataId: DataId) => Promise<void>;
    components: (
      modelId: MaybeRefOrGetter<ModelId | undefined>,
    ) => Readonly<Ref<readonly ModelComponentRecord[]>>;
    relations: (
      modelId: MaybeRefOrGetter<ModelId | undefined>,
    ) => Readonly<Ref<readonly ModelComponentRelationRecord[]>>;
  };
  // The user can open several viewers, or none: every viewer shows the same data
  readonly viewer: {
    // In every viewer
    focus: (dataId: DataId) => void;
    // Undefined when the data is not drawn
    bounds: (dataId: DataId) => Bounds | undefined;
    // Empty when nothing is drawn
    visibleBounds: () => Bounds[];
    // Every viewer, to show a change of the data
    render: () => Promise<void>;
  };
  readonly feedback: {
    warning: (message: Description) => void;
    error: (message: Description) => void;
    success: (message: Description) => void;
  };
  readonly back: {
    readonly schemas: BackSchemas;
    request: <Response>(schema: RequestSchema, params?: object) => Promise<Response>;
  };
  readonly microservice: {
    // Given by the loader
    readonly port: string;
    readonly serverPort: string | undefined;
    readonly Status: typeof Status;
    register: (store: ExtensionMicroservice) => Promise<void>;
    request: <Response>(
      schema: RequestSchema,
      params?: object,
      callbacks?: RequestCallbacks<Response>,
    ) => Promise<Response>;
    // The events of the microservice's /events stream, sent with the instance token it requires. Only the named
    // Events reach onEvent, their data parsed when it is JSON. Returns what closes the stream
    events: (eventNames: string[], onEvent: (event: string, data: unknown) => void) => () => void;
    // The Authorization of the instance token, for the requests to the microservice outside `request`, such as a
    // Ping that must not count as busy nor log every success
    authHeaders: () => Record<string, string>;
  };
  readonly database: {
    addTables: (tables: Record<TableName, SchemaDefinition>) => Promise<void>;
    table: <Row, Key = string>(name: TableName) => Table<Row, Key>;
  };
  readonly stores: { register: (store: RegisterableStore) => void };
}

export { API_VERSION };
export type { DataManagerTabId, ExtensionAPI, ExtensionTab, ExtensionTool, ImportedItem, ToolId };
export type {
  BackSchemas,
  ExtensionMicroservice,
  RequestCallbacks,
  RequestSchema,
} from "./contract_requests";

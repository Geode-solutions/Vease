// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import { COMPONENT, MODELING, OTHER } from "@vease_tests/utils/extension_api_harness";
import { createTabs, createTools } from "@vease/utils/extension_api/ui";
import { setupActivePinia } from "@vease_tests/utils";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

const TOOL = { id: "aoi", title: "AOI", component: COMPONENT };
const TAB = { id: "classification", title: "Classification", component: COMPONENT };

vi.setConfig({ testTimeout: 10_000 });

describe("extension api tools", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("registers a tool with the id of the extension", () => {
    createTools(MODELING).tools.register(TOOL);

    expect(useUserInterfaceStore().toolsDefinitions).toStrictEqual([
      expect.objectContaining({ ...TOOL, extensionPath: MODELING.id }),
    ]);
  });

  test("ignores the owner a definition gives", () => {
    const forged = { ...TOOL, extensionPath: OTHER.id };
    createTools(MODELING).tools.register(forged);

    expect(useUserInterfaceStore().toolsDefinitions[0]?.extensionPath).toBe(MODELING.id);
  });

  test("refuses a tool without id or component", () => {
    const { tools } = createTools(MODELING);

    expect(() => {
      tools.register({ ...TOOL, id: "" });
    }).toThrow("Tool definition must have an id");
    expect(() => {
      Reflect.apply(tools.register, undefined, [{ id: "aoi" }]);
    }).toThrow("Tool definition must have a component");
    expect(useUserInterfaceStore().toolsDefinitions).toStrictEqual([]);
  });

  test.each([undefined, "", OTHER.id])("refuses the id of a tool owned by %j", (owner) => {
    const userInterfaceStore = useUserInterfaceStore();
    userInterfaceStore.registerToolComponent({ ...TOOL, title: "First" }, owner);

    expect(() => {
      createTools(MODELING).tools.register(TOOL);
    }).toThrow('The tool "aoi" already exists');
    expect(userInterfaceStore.toolsDefinitions).toStrictEqual([
      expect.objectContaining({ title: "First", extensionPath: owner }),
    ]);
  });

  test("replaces its own tool", () => {
    const { tools } = createTools(MODELING);
    tools.register({ ...TOOL, description: "first" });
    tools.register({ id: TOOL.id, title: "Second", component: COMPONENT });
    const { toolsDefinitions } = useUserInterfaceStore();

    expect(toolsDefinitions).toHaveLength(1);
    expect(toolsDefinitions[0]?.title).toBe("Second");
    expect(toolsDefinitions[0]?.description).toBeUndefined();
  });

  test("opens and closes the create tools panel", () => {
    const userInterfaceStore = useUserInterfaceStore();
    const { tools } = createTools(MODELING);
    tools.open();

    expect(userInterfaceStore.showCreateTools).toBe(true);

    tools.close();

    expect(userInterfaceStore.showCreateTools).toBe(false);
  });

  test("dispose removes only the tools of the extension", () => {
    const first = createTools(MODELING);
    first.tools.register(TOOL);
    createTools(OTHER).tools.register({ ...TOOL, id: "voi" });
    first.dispose();

    expect(useUserInterfaceStore().toolsDefinitions.map(({ id }) => id)).toStrictEqual(["voi"]);
  });
});

describe("extension api tabs", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("registers a tab with the id of the extension", () => {
    createTabs(MODELING).tabs.register(TAB);

    expect(useUserInterfaceStore().dataManagerTabs).toStrictEqual([
      expect.objectContaining({ ...TAB, extensionId: MODELING.id }),
    ]);
  });

  test("ignores the owner a definition gives", () => {
    const forged = { ...TAB, extensionId: OTHER.id };
    createTabs(MODELING).tabs.register(forged);

    expect(useUserInterfaceStore().dataManagerTabs[0]?.extensionId).toBe(MODELING.id);
  });

  test("refuses a tab without id or component", () => {
    const { tabs } = createTabs(MODELING);

    expect(() => {
      tabs.register({ ...TAB, id: "" });
    }).toThrow("Tab definition must have an id");
    expect(() => {
      Reflect.apply(tabs.register, undefined, [{ id: "classification" }]);
    }).toThrow("Tab definition must have a component");
    expect(useUserInterfaceStore().dataManagerTabs).toStrictEqual([]);
  });

  test.each([undefined, OTHER.id])("refuses the id of a tab owned by %j", (extensionId) => {
    const userInterfaceStore = useUserInterfaceStore();
    userInterfaceStore.registerDataManagerTab({ ...TAB, title: "First", extensionId });

    expect(() => {
      createTabs(MODELING).tabs.register(TAB);
    }).toThrow('The tab "classification" already exists');
    expect(userInterfaceStore.dataManagerTabs).toStrictEqual([
      expect.objectContaining({ title: "First", extensionId }),
    ]);
  });

  test("refuses the id of the built-in data tab", () => {
    expect(() => {
      createTabs(MODELING).tabs.register({ ...TAB, id: "data" });
    }).toThrow('The tab "data" already exists');
  });

  test("replaces its own tab", () => {
    const { tabs } = createTabs(MODELING);
    tabs.register(TAB);
    tabs.register({ ...TAB, title: "Second" });
    const { dataManagerTabs } = useUserInterfaceStore();

    expect(dataManagerTabs).toHaveLength(1);
    expect(dataManagerTabs[0]?.title).toBe("Second");
  });

  test("dispose removes only the tabs of the extension", () => {
    useUserInterfaceStore().registerDataManagerTab({ ...TAB, id: "vease" });
    const first = createTabs(MODELING);
    first.tabs.register(TAB);
    createTabs(OTHER).tabs.register({ ...TAB, id: "notes" });
    first.dispose();

    expect(useUserInterfaceStore().dataManagerTabs.map(({ id }) => id)).toStrictEqual([
      "vease",
      "notes",
    ]);
  });
});

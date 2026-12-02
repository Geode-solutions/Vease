import { type Mock, beforeEach, describe, expect, test, vi } from "vitest";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import type ChatPiP from "@vease/components/chat/ChatPiP.vue";
import type CreateTools from "@vease/components/CreateTools.vue";
import type DataManagerPiP from "@vease/components/datamanager/DataManagerPiP.vue";
import DragAndDrop from "@ogw_front/components/DragAndDrop.vue";
import DrawerManager from "@vease/components/Layout/DrawerManager.vue";
import type Extension from "@vease/components/Extension.vue";
import type GlassCard from "@ogw_front/components/GlassCard.vue";
import type StepImport from "@vease/components/StepImport.vue";
import type { useUserInterfaceStore } from "@vease/stores/user_interface";
import { useViewerStore } from "@ogw_front/stores/viewer";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/components/GlassCard.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of the component this suite touches
  default: {
    name: "GlassCard",
    props: ["escapeFunction"],
    template: "<div class='glass-card-stub'><slot /></div>",
  } as unknown as typeof GlassCard,
}));

vi.mock(import("@vease/components/StepImport.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of the component this suite touches
  default: {
    name: "StepImport",
    template: "<div data-testid='step-import-stub'>StepImport</div>",
  } as unknown as typeof StepImport,
}));

vi.mock(import("@vease/components/CreateTools.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of the component this suite touches
  default: {
    name: "CreateTools",
    template: "<div data-testid='create-tools-stub'>CreateTools</div>",
  } as unknown as typeof CreateTools,
}));

vi.mock(import("@vease/components/Extension.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of the component this suite touches
  default: {
    name: "Extension",
    template: "<div data-testid='extension-stub'>Extension</div>",
  } as unknown as typeof Extension,
}));

vi.mock(import("@ogw_front/components/DragAndDrop.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of the component this suite touches
  default: {
    name: "DragAndDrop",
    template: "<div data-testid='drag-and-drop-stub'>DragAndDrop</div>",
  } as unknown as typeof DragAndDrop,
}));

vi.mock(import("@vease/components/datamanager/DataManagerPiP.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of the component this suite touches
  default: {
    name: "DataManagerPiP",
    template: "<div data-testid='data-manager-pip-stub'>DataManagerPiP</div>",
  } as unknown as typeof DataManagerPiP,
}));

vi.mock(import("@vease/components/chat/ChatPiP.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of the component this suite touches
  default: {
    name: "ChatPiP",
    template: "<div data-testid='chat-pip-stub'>ChatPiP</div>",
  } as unknown as typeof ChatPiP,
}));

function mockViewerStore(pickingMode = false): void {
  useViewerStore().picking_mode = pickingMode;
}

interface MockUiStore {
  showStepper: boolean;
  showCreateTools: boolean;
  showExtensions: boolean;
  showDataManagerPiP: boolean;
  showChatPiP: boolean;
  droppedFiles: File[];
  setShowStepper: Mock<(value: boolean) => void>;
  setShowCreateTools: Mock<(value: boolean) => void>;
  setShowExtensions: Mock<(value: boolean) => void>;
  anyOverlayOpen: boolean;
  closeAllDrawers: Mock<() => void>;
}

function createMockUiStore(overrides: Partial<MockUiStore> = {}): MockUiStore {
  const store = {
    showStepper: false,
    showCreateTools: false,
    showExtensions: false,
    showDataManagerPiP: false,
    showChatPiP: false,
    droppedFiles: [] as File[],
    setShowStepper: vi.fn<(val: boolean) => void>(),
    setShowCreateTools: vi.fn<(val: boolean) => void>(),
    setShowExtensions: vi.fn<(val: boolean) => void>(),
    closeAllDrawers: vi.fn<() => void>(),
    ...overrides,
  };
  // Computed by the real store
  return {
    anyOverlayOpen: store.showStepper || store.showCreateTools || store.showExtensions,
    ...store,
  };
}

describe("drawermanager component", () => {
  beforeEach(() => {
    setupActivePinia();
    mockViewerStore(false);
  });

  test("renders overlay and stepimport when showstepper is true", async () => {
    const mockUi = createMockUiStore({ showStepper: true });
    const wrapper = mountWithPlugins(DrawerManager, {
      props: {
        // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the subset of the store this suite touches
        userInterfaceStore: mockUi as unknown as ReturnType<typeof useUserInterfaceStore>,
      },
      attachTo: document.body,
    });

    expect(wrapper.find(".drawer-overlay").exists()).toBe(true);
    expect(wrapper.find("[data-testid='DataImportStepper']").exists()).toBe(true);

    await wrapper.find(".drawer-overlay").trigger("click");

    expect(mockUi.closeAllDrawers).toHaveBeenCalledWith();
  });

  test("renders createtools when showcreatetools is true", () => {
    const mockUi = createMockUiStore({ showCreateTools: true });
    const wrapper = mountWithPlugins(DrawerManager, {
      props: {
        // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the subset of the store this suite touches
        userInterfaceStore: mockUi as unknown as ReturnType<typeof useUserInterfaceStore>,
      },
    });

    expect(wrapper.find("[data-testid='create-tools-stub']").exists()).toBe(true);
  });

  test("renders extension when showextensions is true", () => {
    const mockUi = createMockUiStore({ showExtensions: true });
    const wrapper = mountWithPlugins(DrawerManager, {
      props: {
        // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the subset of the store this suite touches
        userInterfaceStore: mockUi as unknown as ReturnType<typeof useUserInterfaceStore>,
      },
    });

    expect(wrapper.find("[data-testid='extension-stub']").exists()).toBe(true);
  });

  test("emits files-dropped when draganddrop emits files-selected", () => {
    const mockUi = createMockUiStore();
    const wrapper = mountWithPlugins(DrawerManager, {
      props: {
        // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the subset of the store this suite touches
        userInterfaceStore: mockUi as unknown as ReturnType<typeof useUserInterfaceStore>,
      },
    });

    const testFile = new File(["content"], "test.txt", { type: "text/plain" });
    const dragAndDropComp = wrapper.findComponent(DragAndDrop);
    dragAndDropComp.vm.$emit("files-selected", [testFile]);

    expect(wrapper.emitted("files-dropped")).toStrictEqual([[[testFile], undefined]]);
  });

  test("emits the viewer under the pointer, even below the drag overlay", () => {
    const viewerElement = document.createElement("div");
    viewerElement.dataset.viewerId = "viewer_2";
    const child = document.createElement("canvas");
    viewerElement.append(child);
    // The drag overlay is the top element at the drop point, the viewer is below
    const overlay = document.createElement("div");
    // The test DOM does not implement elementsFromPoint
    Object.defineProperty(document, "elementsFromPoint", {
      configurable: true,
      value: vi.fn<Document["elementsFromPoint"]>().mockReturnValue([overlay, child]),
    });
    const mockUi = createMockUiStore();
    const wrapper = mountWithPlugins(DrawerManager, {
      props: {
        // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the subset of the store this suite touches
        userInterfaceStore: mockUi as unknown as ReturnType<typeof useUserInterfaceStore>,
      },
    });

    const testFile = new File(["content"], "test.txt", { type: "text/plain" });
    globalThis.dispatchEvent(new DragEvent("drop", { clientX: 10, clientY: 20 }));
    wrapper.findComponent(DragAndDrop).vm.$emit("files-selected", [testFile]);

    expect(wrapper.emitted("files-dropped")).toStrictEqual([[[testFile], "viewer_2"]]);
  });

  test("gives each drop in quick succession its own viewer", () => {
    const viewerElements = ["viewer_1", "viewer_2"].map((viewerId) => {
      const element = document.createElement("canvas");
      const viewer = document.createElement("div");
      viewer.dataset.viewerId = viewerId;
      viewer.append(element);
      return element;
    });
    const [first, second] = viewerElements;
    // Every mounted manager listens to the drop: the element under the pointer is set per drop
    let underPointer = first as Element;
    Object.defineProperty(document, "elementsFromPoint", {
      configurable: true,
      value: vi.fn<Document["elementsFromPoint"]>(() => [underPointer]),
    });
    const wrapper = mountWithPlugins(DrawerManager, {
      props: {
        // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the subset of the store this suite touches
        userInterfaceStore: createMockUiStore() as unknown as ReturnType<
          typeof useUserInterfaceStore
        >,
      },
    });
    const fileA = new File(["a"], "a.txt");
    const fileB = new File(["b"], "b.txt");

    globalThis.dispatchEvent(new DragEvent("drop"));
    wrapper.findComponent(DragAndDrop).vm.$emit("files-selected", [fileA]);
    underPointer = second as Element;
    globalThis.dispatchEvent(new DragEvent("drop"));
    wrapper.findComponent(DragAndDrop).vm.$emit("files-selected", [fileB]);

    expect(wrapper.emitted("files-dropped")).toStrictEqual([
      [[fileA], "viewer_1"],
      [[fileB], "viewer_2"],
    ]);
  });

  test("renders datamanagerpip and chatpip when flags are enabled", () => {
    const mockUi = createMockUiStore({
      showDataManagerPiP: true,
      showChatPiP: true,
    });
    const wrapper = mountWithPlugins(DrawerManager, {
      props: {
        // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the subset of the store this suite touches
        userInterfaceStore: mockUi as unknown as ReturnType<typeof useUserInterfaceStore>,
      },
    });

    expect(wrapper.find("[data-testid='data-manager-pip-stub']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='chat-pip-stub']").exists()).toBe(true);
  });

  test("hides overlay when picking_mode is active", () => {
    mockViewerStore(true);
    const mockUi = createMockUiStore({ showStepper: true });
    const wrapper = mountWithPlugins(DrawerManager, {
      props: {
        // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the subset of the store this suite touches
        userInterfaceStore: mockUi as unknown as ReturnType<typeof useUserInterfaceStore>,
      },
      attachTo: document.body,
    });

    const overlay = wrapper.find(".drawer-overlay");

    expect(overlay.attributes("style")).toContain("display: none;");
  });
});

// Third party imports
import { type Mock, vi } from "vitest";

// Local imports
import { useViewerStore } from "@ogw_front/stores/viewer";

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

export { createMockUiStore, mockViewerStore };
export type { MockUiStore };

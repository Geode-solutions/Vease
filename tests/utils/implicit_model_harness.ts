// Third party imports
import type { Mock } from "vitest";

// Local imports
import type { DataItem } from "@ogw_front/stores/data";
import type { GeodeObjectType } from "@geode/opengeodeweb-microservice/data_types";
import { MODEL } from "@vease_tests/unit/utils/controller/handlers/style/fixtures";

function implicitModelItem(geodeObjectType: GeodeObjectType): DataItem {
  return {
    ...MODEL,
    data_id: `model-${geodeObjectType}`,
    name: geodeObjectType,
    geode_object_type: geodeObjectType,
  };
}

function registerModel(
  stores: { dataStore: { item: Mock<(id: string) => Promise<DataItem>> } },
  modelItem: DataItem,
): void {
  stores.dataStore.item.mockResolvedValue(modelItem);
}

export { implicitModelItem, registerModel };

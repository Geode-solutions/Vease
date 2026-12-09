// Local imports
import type { DataItem } from "@ogw_front/stores/data";
import DataTable from "@vease/components/datamanager/DataTable.vue";
import { mountWithPlugins } from "@vease_tests/utils";

function itemCreatedAt(createdAt: Date): DataItem {
  return {
    data_id: "item",
    geode_id: "00000000-0000-0000-0000-000000000001",
    name: "Surface",
    geode_object_type: "TriangulatedSurface3D",
    viewer_object_type: "mesh",
    visible: true,
    created_at: createdAt.toISOString(),
  };
}

function dateCellText(createdAt: Date): string {
  const wrapper = mountWithPlugins(DataTable, {
    props: { items: [itemCreatedAt(createdAt)], search: "", compact: false },
  });
  return wrapper.find('[data-testid="dateCell"]').text();
}

export { dateCellText, itemCreatedAt };

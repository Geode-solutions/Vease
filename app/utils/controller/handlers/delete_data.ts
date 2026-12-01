// Local imports
import { type FailedData, forEachData, withFailed } from "@vease/utils/controller/for_each_data";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import { deleteData as deleteDataItem } from "@vease/utils/data_actions";
import { getDataItem } from "@vease/utils/controller/targets";
import { renderEveryScene } from "@ogw_front/utils/render_every_scene";

interface DeleteDataParams {
  ids: DataId[];
}

async function deleteData(params: unknown): Promise<{ ids: DataId[]; failed?: FailedData[] }> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { ids } = params as DeleteDataParams;
  const { ids: deleted, failed } = await forEachData(ids, async (dataId) => {
    await getDataItem(dataId);
    await deleteDataItem(dataId);
  });
  // Every scene that showed a deleted data is drawn again
  await renderEveryScene();
  return withFailed({ ids: deleted }, failed);
}

export { deleteData };

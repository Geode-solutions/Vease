// What the style browser commands answer, for the response check of their controller routes

const RANGE_MAXIMUM = 100;
const TIME_STEP = 0.5;

interface AttributeColoring {
  id: string;
  target: string;
  location: string;
  attribute: string;
  item: number;
  colormap: string;
  minimum: number;
  maximum: number;
  timeStep?: number;
}

// The coloring each data gets from an attribute route, style/<mesh|model>/<target>/<location>/attribute.
// The first data shows a time step, the others an attribute that does not vary in time
function attributeColorings(route: string, ids: string[]): AttributeColoring[] {
  const [, target = "", location = ""] = route.split("/");
  return ids.map((id, index) => {
    const coloring: AttributeColoring = {
      id,
      target,
      location,
      attribute: "depth",
      item: 0,
      colormap: "batlow",
      minimum: 0,
      maximum: RANGE_MAXIMUM,
    };
    if (index === 0) {
      coloring.timeStep = TIME_STEP;
    }
    return coloring;
  });
}

// A style answer where the second data could not be styled
function partlyStyled(styledId: string, failedId: string): { ids: string[]; failed: object[] } {
  return {
    ids: [styledId],
    failed: [{ id: failedId, error: `No data with id "${failedId}"; read vease://data` }],
  };
}

export { type AttributeColoring, attributeColorings, partlyStyled };

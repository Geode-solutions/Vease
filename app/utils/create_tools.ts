import type { Component } from "vue";

function asyncTool(load: () => Promise<Component>): Component {
  return markRaw(defineAsyncComponent(load));
}

// Their texts are in i18n/locales, under `features.create.<id>`
const TOOLS = [
  {
    id: "Point",
    iconType: "icon",
    iconSource: "ph-dot-outline",
    component: asyncTool(async () => {
      const component = await import("@vease/components/tools/CreatePoint.vue");
      return component;
    }),
  },
  {
    id: "Curve",
    iconType: "icon",
    iconSource: "ph-line-segments",
    component: asyncTool(async () => {
      const component = await import("@vease/components/tools/CreateCurve.vue");
      return component;
    }),
  },
  {
    id: "PolygonalSurface",
    iconType: "icon",
    iconSource: "ph-polygon",
    component: asyncTool(async () => {
      const component = await import("@vease/components/tools/CreatePolygonalSurface.vue");
      return component;
    }),
  },
  {
    id: "HorizonStack",
    iconType: "icon",
    iconSource: "ph-stack",
    component: asyncTool(async () => {
      const component = await import("@vease/components/tools/CreateHorizonStack.vue");
      return component;
    }),
  },
];

export { TOOLS };

type LoadId = string;

interface ExtensionModules {
  vue: object;
  pinia: object;
  dexie: object;
}

const MODULES_GLOBAL = "__VEASE_EXTENSION_MODULES__";
const modulesByLoad: Record<LoadId, ExtensionModules> = {};

function shareExtensionModules(loadId: LoadId, modules: ExtensionModules): () => void {
  modulesByLoad[loadId] = modules;
  Reflect.set(globalThis, MODULES_GLOBAL, modulesByLoad);
  return () => {
    Reflect.deleteProperty(modulesByLoad, loadId);
  };
}

function getExtensionModules(loadId: LoadId): ExtensionModules {
  const modules = modulesByLoad[loadId];
  if (!modules) {
    throw new Error(`No modules are shared for the extension load ${loadId}`);
  }
  return modules;
}

export { MODULES_GLOBAL, getExtensionModules, shareExtensionModules };
export type { ExtensionModules, LoadId };

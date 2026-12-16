// Local imports
import {
  type ExtensionModules,
  type LoadId,
  MODULES_GLOBAL,
  getExtensionModules,
} from "@vease/utils/extension_runtime/modules";

const MODULES_WITH_DEFAULT_EXPORT = new Set<keyof ExtensionModules>(["vue", "pinia"]);

function moduleUrl(loadId: LoadId, name: keyof ExtensionModules): string {
  const exportedNames = Object.keys(getExtensionModules(loadId)[name]).filter(
    (key) => key !== "default",
  );
  const defaultExport = MODULES_WITH_DEFAULT_EXPORT.has(name) ? "export default shared;" : "";
  const source = `
    const shared = globalThis.${MODULES_GLOBAL}[${JSON.stringify(loadId)}].${name};
    ${defaultExport}
    ${exportedNames.map((key) => `export const ${key} = shared.${key};`).join("")}
  `;
  return `data:text/javascript,${encodeURIComponent(source)}`;
}

function transformExtensionCode(code: string, loadId: LoadId): string {
  let transformedCode = code;
  for (const name of ["vue", "pinia", "dexie"] as const) {
    transformedCode = transformedCode.replaceAll(
      new RegExp(`from\\s+["']${name}["']`, "gu"),
      () => `from "${moduleUrl(loadId, name)}"`,
    );
  }
  return transformedCode;
}

export { transformExtensionCode };

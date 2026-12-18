// Local imports
import {
  type ExtensionModules,
  type LoadId,
  shareExtensionModules,
} from "@vease/utils/extension_runtime/modules";

const URL_PATTERN = /from "(?<url>data:text\/javascript,[^"]+)"/u;

let removals: (() => void)[] = [];

function shareTestModules(loadId: LoadId, modules: Partial<ExtensionModules> = {}): void {
  removals.push(shareExtensionModules(loadId, { vue: {}, pinia: {}, dexie: {}, ...modules }));
}

function removeTestModules(): void {
  for (const remove of removals) {
    remove();
  }
  removals = [];
}

function moduleUrl(code: string): string {
  return URL_PATTERN.exec(code)?.groups?.url ?? "";
}

function decodedModuleSource(code: string): string {
  return decodeURIComponent(moduleUrl(code));
}

async function importTransformedModule(code: string): Promise<object> {
  const loaded: unknown = await import(
    /* @vite-ignore */
    moduleUrl(code)
  );
  if (typeof loaded !== "object" || loaded === null) {
    throw new TypeError("The transformed code is not a module");
  }
  return loaded;
}

export { decodedModuleSource, importTransformedModule, removeTestModules, shareTestModules };

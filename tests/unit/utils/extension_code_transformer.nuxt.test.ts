// Third party imports
import { afterEach, describe, expect, test, vi } from "vitest";

// Local imports
import {
  decodedModuleSource,
  importTransformedModule,
  removeTestModules,
  shareTestModules,
} from "@vease_tests/utils/extension_modules_harness";
import { transformExtensionCode } from "@vease/utils/extension_code_transformer";

vi.setConfig({ testTimeout: 10_000 });

const LOAD_ID = "load-1";
const VUE_IMPORT = 'import { ref } from "vue";';

describe("the transformExtensionCode utility", () => {
  afterEach(removeTestModules);

  test.each(["vue", "pinia", "dexie"])(
    "transforms %s imports to data URLs reading the modules of the load",
    (name) => {
      shareTestModules(LOAD_ID);
      const outputCode = transformExtensionCode(`import { x } from "${name}";`, LOAD_ID);

      expect(outputCode).toContain('from "data:text/javascript,');
      expect(decodedModuleSource(outputCode)).toContain(
        `globalThis.__VEASE_EXTENSION_MODULES__["${LOAD_ID}"].${name}`,
      );
    },
  );

  test("gives two different urls for two load ids", () => {
    shareTestModules("first");
    shareTestModules("second");

    expect(transformExtensionCode(VUE_IMPORT, "first")).not.toBe(
      transformExtensionCode(VUE_IMPORT, "second"),
    );
  });

  test("exports statically the names of the shared module", () => {
    shareTestModules(LOAD_ID, { vue: { ref: vi.fn<() => void>() } });
    const source = decodedModuleSource(transformExtensionCode(VUE_IMPORT, LOAD_ID));

    expect(source).toContain("export const ref = shared.ref;");
    expect(source).toContain("export default shared;");
  });

  test("does not export a name that is not an identifier", () => {
    shareTestModules(LOAD_ID, { vue: { ref: vi.fn<() => void>(), "module.exports": {} } });
    const source = decodedModuleSource(transformExtensionCode(VUE_IMPORT, LOAD_ID));

    expect(source).toContain("export const ref = shared.ref;");
    expect(source).not.toContain("module.exports");
  });

  test("leaves other imports and store calls unchanged", () => {
    shareTestModules(LOAD_ID);
    const code = [
      'import { useAppStore } from "@ogw_front/app/stores/app.js";',
      "const store = useInfraStore();",
    ].join("\n");

    expect(transformExtensionCode(code, LOAD_ID)).toBe(code);
  });

  test("shares only liveQuery from dexie", () => {
    shareTestModules(LOAD_ID, { dexie: { liveQuery: vi.fn<() => void>() } });
    const source = decodedModuleSource(
      transformExtensionCode('import { liveQuery } from "dexie";', LOAD_ID),
    );

    expect(source).toContain("export const liveQuery = shared.liveQuery;");
    expect(source.match(/export /gu)).toHaveLength(1);
  });

  test("the data module reads the shared module of its load", async () => {
    const shared = vi.fn<() => string>();
    shareTestModules(LOAD_ID, { pinia: { storeToRefs: shared } });
    const loaded = await importTransformedModule(
      transformExtensionCode('import { storeToRefs } from "pinia";', LOAD_ID),
    );

    expect(Reflect.get(loaded, "storeToRefs")).toBe(shared);
  });

  test("refuses a load id with no shared modules", () => {
    expect(() => transformExtensionCode(VUE_IMPORT, "unknown")).toThrow("unknown");
  });
});

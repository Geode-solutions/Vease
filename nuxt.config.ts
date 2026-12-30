// Node imports
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

// Third party imports
import { DARK_THEME_NAME, LIGHT_THEME_NAME, THEMES } from "@geode/style";
import { defaultClientConditions, searchForWorkspaceRoot } from "vite";

// Local imports
import { FIREBASE_PROJECT_ID } from "./shared/firebase";
import { LANGUAGE_CODES } from "@geode/opengeodeweb-front/shared/languages.ts";
import { sourceConditions } from "./utils/source_conditions";
import package_json from "./package.json" with { type: "json" };

const __dirname = import.meta.dirname;
// The Geode-solutions logos, served under /logos (favicon)
const styleLogosDirectory = path.dirname(
  createRequire(import.meta.url).resolve("@geode/style/logos/favicon.svg"),
);

const serverDirectories = ["local", "microservice", "cloud"];

let types_dir = path.resolve(__dirname, ".nuxt");

// Oxlint's type-aware linter auto-discovers each file's nearest tsconfig.json
// By walking up directories, and any "extends" on that discovered file makes
// Its whole type-aware resolution collapse: every symbol coming through the
// Aliases normally only defined in .nuxt/tsconfig.json (@ogw_shared, etc.,
// But also Nuxt's own #app/#imports/defineStore auto-imports) becomes an
// `error` type, even though tsc/vue-tsc resolve the exact same "extends"
// Chain correctly (oxc-project/oxc#22345). The only fix is for the root
// Tsconfig.json to be fully self-contained: no "extends", with its own copy
// Of .nuxt/tsconfig.json's compilerOptions.paths (re-relativized here, since
// They're written relative to .nuxt/) and a deliberately project-wide
// "include" (unlike .nuxt/tsconfig.json's own include, which only covers
// Nuxt's conventional folders and would otherwise silently drop internal/,
// Tests/, etc. from the program). Regenerated on every Nuxt prepare so it
// Can never drift from what Nuxt actually resolves.
function remap_path_to_root(target: string, types_dir: string): string {
  const relative = path
    .relative(__dirname, path.resolve(types_dir, target))
    .split(path.sep)
    .join("/");
  return relative.startsWith("./") || relative.startsWith("../") ? relative : `./${relative}`;
}

function getIgnoredDirectories(directoriesToKeep: string[]): string[] {
  return serverDirectories
    .filter((directory) => !directoriesToKeep.includes(directory))
    .map((directory) => `api/${directory}/**`);
}

function nitroIgnoreConfig(): string[] {
  const mode = process.env.MODE;
  if (!mode) {
    throw new Error("No mode provided");
  }
  if (mode === "DESKTOP" || mode === "BROWSER") {
    return getIgnoredDirectories(["local", "microservice"]);
  }
  if (mode === "CLOUD") {
    return getIgnoredDirectories([]);
  }
  if (mode === "CLOUD_SERVER") {
    return getIgnoredDirectories(["cloud", "microservice"]);
  }
  if (mode === "NODE") {
    return getIgnoredDirectories(["**"]);
  }
  throw new Error(`Unknown mode provided: ${mode}`);
}

const DESKTOP_MODULES = ["nuxt-electron"];

// Login is required, except in a browser build made outside CI: the browser mode is never shipped,
// It only serves local dev and tests. Decided at build time, so no variable can lift it from a release.
// The browser e2e tests read $CI the same way to know whether to sign in (browserNeedsSession in
// tests/e2e/utils/navigate_session.ts): build and run them with the same $CI.
const requireLogin = !(process.env.MODE === "BROWSER" && !process.env.CI);

// oxlint-disable-next-line import/no-default-export
export default defineNuxtConfig({
  appConfig: {
    vease: { requireLogin },
  },
  runtimeConfig: {
    public: {
      VERSION: package_json.version,
      COMMAND_BACK: "vease-back",
      COMMAND_VIEWER: "vease-viewer",
      NUXT_ROOT_PATH: __dirname,
    },
  },
  extends: ["@geode/opengeodeweb-front"],

  alias: {
    "@vease": path.resolve(__dirname, "app"),
    "@vease_server": path.resolve(__dirname, "server"),
    "@vease_tests": path.resolve(__dirname, "tests"),
  },

  imports: {
    scan: false,
  },

  // The texts of the app, added to those of OpenGeodeWeb-Front
  i18n: {
    locales: LANGUAGE_CODES.map((code) => ({ code, file: `${code}.json` })),
  },

  modules: [
    ...(process.env.MODE === "DESKTOP" ? DESKTOP_MODULES : []),
    "vuetify-nuxt-module",
    [
      "@pinia/nuxt",
      {
        autoImports: ["storeToRefs", "defineStore"],
      },
    ],
    "@vueuse/nuxt",
    "nuxt-vuefire",
    "@nuxtjs/mcp-toolkit",
  ].filter(Boolean),

  plugins: ["@geode/opengeodeweb-front/app/plugins/auto_store_register.ts"],

  nitro: {
    ignore: nitroIgnoreConfig(),
    publicAssets: [{ dir: styleLogosDirectory, baseURL: "/logos" }],
  },

  mcp: {
    name: "Vease",
    description: "Control the application with a set of commands",
  },

  ssr: false,
  electron: {
    build: [
      {
        // Main-Process entry file of the Electron App.
        entry: "electron/main.ts",
        // Merged with the "node" condition of vite-plugin-electron
        vite: { resolve: { conditions: sourceConditions() } },
      },
      {
        entry: "electron/preload.ts",
        onstart(args) {
          args.reload();
        },
      },
    ],
    // TO REMOVE TEMPORARY
    disableDefaultOptions: true,
  },

  vuetify: {
    moduleOptions: {
      enableRules: false,
      rulesConfiguration: {
        fromLabs: false,
      },
    },
    vuetifyOptions: {
      defaults: {
        VImg: {
          draggable: false,
        },
        VSwitch: {
          color: "success",
          inset: true,
        },
      },
      labComponents: true,
      theme: {
        defaultTheme: LIGHT_THEME_NAME,
        themes: {
          [LIGHT_THEME_NAME]: THEMES.light,
          [DARK_THEME_NAME]: THEMES.dark,
        },
      },
    },
  },

  vuefire: {
    config: {
      apiKey: "AIzaSyCsPrp1QyFO77ctNk8gMISzXfSV-QqrpOw",
      authDomain: `${FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: FIREBASE_PROJECT_ID,
    },
    auth: {
      enabled: true,
    },
  },

  app: {
    head: {
      titleTemplate: "Vease",
      meta: [
        { charset: "utf8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        {
          key: "description",
          name: "description",
          content: "Platform for geological data visualization",
        },
      ],
      link: [
        { rel: "icon", type: "image/svg+xml", href: "/logos/favicon.svg" },
        { rel: "icon", type: "image/ico", href: "/favicon.ico", sizes: "32x32" },
      ],
    },
  },

  vue: {
    compilerOptions: {
      isCustomElement: (tag) => ["md-linedivider"].includes(tag),
    },
  },

  css: ["@geode/style/fonts.css", "@geode/style/style.css", "@vease/assets/css/main.css"],

  vite: {
    resolve: {
      conditions: [...sourceConditions(), ...defaultClientConditions],
    },
    server: {
      fs: {
        allow: [searchForWorkspaceRoot(process.cwd())],
      },
    },
    optimizeDeps: {
      include: [
        "@geode/opengeodeweb-front",
        "@ai-sdk/vue",
        "ai",
        "bowser",
        "compare-versions",
        "vuefire",
      ],
    },
  },

  router: {
    options: {
      hashMode: process.env.MODE === "DESKTOP",
    },
  },

  hooks: {
    // TsConfig paths are relative to the types dir. It is not the build dir: some runs
    // Build in node_modules/.cache/nuxt/.nuxt, the types stay in .nuxt
    ready: (nuxt) => {
      types_dir = nuxt.options.typesDir;
    },
    "prepare:types": ({ tsConfig }) => {
      const paths = tsConfig.compilerOptions?.paths;
      if (!paths) {
        return;
      }
      const root_paths = Object.fromEntries(
        Object.entries(paths).map(([alias, targets]) => [
          alias,
          targets.map((target) => remap_path_to_root(target, types_dir)),
        ]),
      );
      fs.writeFileSync(
        path.resolve(__dirname, "tsconfig.json"),
        `${JSON.stringify(
          {
            compilerOptions: { ...tsConfig.compilerOptions, paths: root_paths },
            include: ["**/*", remap_path_to_root("./nuxt.d.ts", types_dir)],
          },
          undefined,
          2,
        )}\n`,
      );
    },
  },

  compatibilityDate: "2025-03-27",
});

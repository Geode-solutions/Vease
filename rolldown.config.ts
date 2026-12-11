import fs from "node:fs";
import path from "node:path";

import { defineConfig } from "rolldown";

function collectTsFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(entryPath));
    } else if (entry.name.endsWith(".ts")) {
      files.push(entryPath);
    }
  }
  return files;
}

const packageJson: unknown = JSON.parse(fs.readFileSync("package.json", "utf8"));
if (
  typeof packageJson !== "object" ||
  packageJson === null ||
  !("name" in packageJson) ||
  typeof packageJson.name !== "string"
) {
  throw new Error('package.json is missing a string "name" field');
}
const ownPackageName = packageJson.name;

// `@vease_tests/*`, `@vease_utils/*` and `@vease_electron/*` are tsconfig path aliases understood by Playwright's
// Own TS loader at dev time, but rolldown doesn't read tsconfig paths, so it would otherwise
// Leave these specifiers untouched as unresolvable bare imports in the compiled output.
const TSCONFIG_ALIASES: readonly { prefix: string; root: string }[] = [
  { prefix: "@vease_tests/", root: "tests/e2e" },
  { prefix: "@vease_utils/", root: "utils" },
  { prefix: "@vease_electron/", root: "electron" },
];

function isExternal(id: string): boolean {
  if (
    id.startsWith(".") ||
    path.isAbsolute(id) ||
    TSCONFIG_ALIASES.some(({ prefix }) => id.startsWith(prefix))
  ) {
    return false;
  }
  if (id === ownPackageName || id.startsWith(`${ownPackageName}/`)) {
    return false;
  }
  return true;
}

function resolveTsconfigAlias(source: string): string | undefined {
  const alias = TSCONFIG_ALIASES.find(({ prefix }) => source.startsWith(prefix));
  if (alias === undefined) {
    return undefined;
  }
  const relativePath = source.slice(alias.prefix.length).replace(/\.(?<ext>js|ts)$/u, "");
  const base = path.resolve(alias.root, relativePath);
  for (const candidate of [`${base}.ts`, `${base}.js`, path.join(base, "index.ts")]) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

const testsAliasPlugin = {
  name: "tests-alias",
  resolveId(
    source: string,
    importer: string | undefined,
  ): string | { id: string; external: boolean } | undefined {
    const resolvedAlias = resolveTsconfigAlias(source);
    if (resolvedAlias !== undefined) {
      return resolvedAlias;
    }
    // Rolldown miscalculates the relative path depth when it recomputes an
    // Externalized relative import (like the repo-root package.json read for the
    // App version/name) against the output location: preserveModules mirrors each
    // Input file's path under ".build", one directory level deeper than the
    // Source tree, so a specifier that is correct from the source file resolves
    // One level short from the compiled output file. Recompute it relative to
    // Where the output file will actually live.
    if (source.endsWith(".json") && source.startsWith(".") && importer !== undefined) {
      const projectRoot = process.cwd();
      const targetAbsPath = path.resolve(path.dirname(importer), source);
      let importerAbsPath = importer;
      if (!path.isAbsolute(importer)) {
        importerAbsPath = path.resolve(projectRoot, importer);
      }
      const outputFileAbsPath = path.resolve(
        projectRoot,
        ".build",
        path.relative(projectRoot, importerAbsPath),
      );
      const relativeSpecifier = path
        .relative(path.dirname(outputFileAbsPath), targetAbsPath)
        .split(path.sep)
        .join("/");
      const id = relativeSpecifier.startsWith(".") ? relativeSpecifier : `./${relativeSpecifier}`;
      return { id, external: true };
    }
    return undefined;
  },
};

const UTILS_FOLDER = "tests/e2e/utils";

function collectAssets(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && !entry.name.endsWith(".ts"))
    .map((entry) => path.join(entry.parentPath, entry.name));
}

// The utils read their files (the basemap test tiles) next to them, in the build too
const utilsAssetsPlugin = {
  name: "utils-assets",
  buildStart(this: {
    emitFile: (file: { type: "asset"; fileName: string; source: Uint8Array }) => string;
  }): void {
    for (const asset of collectAssets(UTILS_FOLDER)) {
      this.emitFile({
        type: "asset",
        fileName: path.relative(".", asset).split(path.sep).join("/"),
        source: fs.readFileSync(asset),
      });
    }
  },
};

// oxlint-disable-next-line import/no-default-export
export default defineConfig({
  input: collectTsFiles(UTILS_FOLDER),
  platform: "node",
  external: isExternal,
  plugins: [testsAliasPlugin, utilsAssetsPlugin],
  output: {
    dir: ".build",
    format: "esm",
    preserveModules: true,
    preserveModulesRoot: ".",
  },
});

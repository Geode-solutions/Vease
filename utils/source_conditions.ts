// The workspace packages export their .ts sources under "geode-source", instead of their gitignored .build.
// The root .npmrc of the workspace enables it for the npm scripts (node-options, passed as NODE_OPTIONS): Vite
// Resolves with the same condition then. Elsewhere (single-repo CI, packaging), the packages resolve to .build.
const SOURCE_CONDITION = "geode-source";
const SOURCE_CONDITION_OPTION = /(?:^|\s)(?:--conditions|-C)[=\s]geode-source(?:\s|$)/u;

function sourceConditions(): string[] {
  if (SOURCE_CONDITION_OPTION.test(process.env.NODE_OPTIONS ?? "")) {
    return [SOURCE_CONDITION];
  }
  return [];
}

export { sourceConditions };

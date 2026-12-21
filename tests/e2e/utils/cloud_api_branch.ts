// Node imports
import { execFileSync } from "node:child_process";

// The Test PR of Cloud-API deploys each branch as its own function, named as its script names it.
// The e2e tests of the same branch sign in through that function, and both repos test the same names.
// Nothing waits for that deploy: rerun the e2e tests once the Test PR of the Cloud-API branch is green.

// Mirrors CLOUD_API_BASE_URL in the nuxt.config.ts of OpenGeodeWeb-Front
const CLOUD_API_BASE_URL = "https://europe-west9-project-98b129be-91e9-491b-8ce.cloudfunctions.net";
// The longest name of a Cloud Function
const MAX_NAME_LENGTH = 63;
const PROBE_TIMEOUT_MS = 30_000;
const NOT_FOUND = 404;
// Deployed as the api and api-next functions, never as a function of their own
const SHARED_BRANCHES = new Set(["", "next", "master"]);

// The Cloud-API the e2e tests use, and why
type ChosenCloudApi =
  | { kind: "default" }
  | { kind: "preset"; url: string }
  | { kind: "not-deployed"; url: string }
  | { kind: "branch"; url: string };

function isSet(value: string | undefined): value is string {
  return value !== undefined && value !== "";
}

// The branch checked out in the current folder, undefined on a detached HEAD or when git fails
function currentGitBranch(): string | undefined {
  try {
    const branch = execFileSync("git", ["branch", "--show-current"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return isSet(branch) ? branch : undefined;
  } catch {
    return undefined;
  }
}

// The function deployed for the branch, undefined when the branch has none
function branchApiName(branch: string): string | undefined {
  // Replaced before lowercasing, like the byte-wise script.
  // Otherwise toLowerCase would fold some non-ASCII characters into ASCII letters.
  const slug = branch
    .replaceAll(/[^A-Za-z0-9]+/gu, "-")
    .toLowerCase()
    .replaceAll(/^-|-$/gu, "");
  if (SHARED_BRANCHES.has(slug)) {
    return undefined;
  }
  return `api-${slug}`.slice(0, MAX_NAME_LENGTH).replace(/-$/u, "");
}

// Whether the function at this url is deployed, asked with the CORS preflight the sign-in sends.
// True on a 2xx, false on a 404.
// Any other answer, a network error or no answer in time throws: the tests never use the wrong api.
async function probeCloudApi(
  url: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs: number = PROBE_TIMEOUT_MS,
): Promise<boolean> {
  let response: Response | undefined = undefined;
  try {
    response = await fetchFn(`${url}/cloud_api/auth/login`, {
      method: "OPTIONS",
      headers: { Origin: "http://localhost", "Access-Control-Request-Method": "POST" },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new Error(`The probe of the Cloud-API ${url} failed: ${String(error)}`, { cause: error });
  }
  if (response.ok) {
    return true;
  }
  if (response.status === NOT_FOUND) {
    return false;
  }
  throw new Error(`The probe of the Cloud-API ${url} answered ${response.status}`);
}

// A pull request run names its branch in GITHUB_HEAD_REF.
// A run dispatched from another repo, like the Merge request, checks the branch out.
// That run names its own branch in GITHUB_REF_NAME, so the git branch comes first.
function runBranch(env: NodeJS.ProcessEnv, gitBranch: () => string | undefined): string {
  if (isSet(env.GITHUB_HEAD_REF)) {
    return env.GITHUB_HEAD_REF;
  }
  const branch = gitBranch();
  if (isSet(branch)) {
    return branch;
  }
  return env.GITHUB_REF_NAME ?? "";
}

// The Cloud-API of the e2e tests: the function of the branch on CI when it is deployed.
// A probe failure throws.
async function resolveBranchCloudApiUrl(
  env: NodeJS.ProcessEnv,
  probe: (url: string) => Promise<boolean> = probeCloudApi,
  gitBranch: () => string | undefined = currentGitBranch,
): Promise<ChosenCloudApi> {
  if (isSet(env.NUXT_PUBLIC_CLOUD_API_URL)) {
    return { kind: "preset", url: env.NUXT_PUBLIC_CLOUD_API_URL };
  }
  if (!isSet(env.CI)) {
    return { kind: "default" };
  }
  const name = branchApiName(runBranch(env, gitBranch));
  if (name === undefined) {
    return { kind: "default" };
  }
  const url = `${CLOUD_API_BASE_URL}/${name}`;
  if (!(await probe(url))) {
    return { kind: "not-deployed", url };
  }
  return { kind: "branch", url };
}

// The log line of the Cloud-API the e2e tests use
function cloudApiLogLine(chosen: ChosenCloudApi): string {
  if (chosen.kind === "default") {
    return "Cloud-API: default for the app version";
  }
  if (chosen.kind === "not-deployed") {
    return `Cloud-API: ${chosen.url} not deployed (404), default for the app version kept`;
  }
  return `Cloud-API: ${chosen.url}`;
}

export {
  CLOUD_API_BASE_URL,
  type ChosenCloudApi,
  branchApiName,
  cloudApiLogLine,
  isSet,
  probeCloudApi,
  resolveBranchCloudApiUrl,
};

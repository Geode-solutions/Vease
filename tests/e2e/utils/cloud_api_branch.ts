// Node imports
import { execFileSync } from "node:child_process";

// The Test PR of Cloud-API deploys each branch as its own function: the e2e tests of the same branch
// Sign in through it. The name follows the script of Cloud-API, the tests of both share their vectors.

// Mirrors CLOUD_API_BASE_URL in the nuxt.config.ts of OpenGeodeWeb-Front
const BASE_URL = "https://europe-west9-project-98b129be-91e9-491b-8ce.cloudfunctions.net";
// The longest name of a Cloud Function
const MAX_NAME_LENGTH = 63;
const PROBE_TIMEOUT_MS = 30_000;
const NOT_FOUND = 404;
// Deployed as the api and api-next functions, never as a function of their own
const SHARED_BRANCHES = new Set(["", "next", "master"]);

// The Cloud-API the e2e tests use: url when the function of the branch answers, probed when one was asked
interface BranchCloudApi {
  url?: string;
  probed?: string;
}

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
  // Replaced before lowercasing, like the byte-wise script: toLowerCase folds some non-ASCII
  // Characters into ASCII letters
  const slug = branch
    .replaceAll(/[^A-Za-z0-9]+/gu, "-")
    .toLowerCase()
    .replaceAll(/^-|-$/gu, "");
  if (SHARED_BRANCHES.has(slug)) {
    return undefined;
  }
  return `api-${slug}`.slice(0, MAX_NAME_LENGTH).replace(/-$/u, "");
}

// Whether the function at this url is deployed, asked by the CORS preflight of the sign-in, as the app
// Sends it: true on a 2xx, false on a 404. Any other answer, a network error or no answer in time
// Throws, so the tests never run against the wrong Cloud-API.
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

// A pull request run names its branch in GITHUB_HEAD_REF. A run dispatched from another repo, like the
// Merge request, checks the branch out but names its own in GITHUB_REF_NAME: the git branch comes first.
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

// The Cloud-API of the branch on CI. No url keeps the default of the app, a probe failure throws.
async function resolveBranchCloudApiUrl(
  env: NodeJS.ProcessEnv,
  probe: (url: string) => Promise<boolean> = probeCloudApi,
  gitBranch: () => string | undefined = currentGitBranch,
): Promise<BranchCloudApi> {
  if (!isSet(env.CI) || isSet(env.NUXT_PUBLIC_CLOUD_API_URL)) {
    return {};
  }
  const name = branchApiName(runBranch(env, gitBranch));
  if (name === undefined) {
    return {};
  }
  const url = `${BASE_URL}/${name}`;
  if (!(await probe(url))) {
    return { probed: url };
  }
  return { url, probed: url };
}

// The log line of the Cloud-API in use, given NUXT_PUBLIC_CLOUD_API_URL after the resolution
function cloudApiLogLine(resolved: BranchCloudApi, cloudApiUrl: string | undefined): string {
  if (isSet(cloudApiUrl)) {
    return `Cloud-API: ${cloudApiUrl}`;
  }
  if (resolved.probed !== undefined) {
    return `Cloud-API: ${resolved.probed} not deployed (404), default for the app version kept`;
  }
  return "Cloud-API: default for the app version";
}

export { branchApiName, cloudApiLogLine, probeCloudApi, resolveBranchCloudApiUrl };

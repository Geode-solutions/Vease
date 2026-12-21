import { describe, expect, test, vi } from "vitest";

import {
  branchApiName,
  cloudApiLogLine,
  probeCloudApi,
  resolveBranchCloudApiUrl,
} from "@vease_tests/e2e/utils/cloud_api_branch";
import { hangingFetch, statusFetch } from "@vease_tests/utils/fake_fetch";

vi.setConfig({ testTimeout: 10_000 });

const BASE_URL = "https://europe-west9-project-98b129be-91e9-491b-8ce.cloudfunctions.net";
const BRANCH_API_URL = `${BASE_URL}/api-feat-user-settings`;
const PROBED_URL = `${BASE_URL}/api-x`;
const LONG_BRANCH_LENGTH = 70;
const LONG_NAME_LENGTH = 54;
const CUT_BRANCH_LENGTH = 53;
const NO_CONTENT = 204;
const NOT_FOUND = 404;
const FORBIDDEN = 403;
const SERVER_ERROR = 500;
const SHORT_TIMEOUT_MS = 10;
// The env of a GitHub Actions run, built from entries: a CI key is shorter than id-length allows
const ON_CI: NodeJS.ProcessEnv = Object.fromEntries([["CI", "true"]]);

// The same vectors as the tests of the Cloud-API script that names the function
const NAMED_BRANCHES: [string, string][] = [
  ["feat/User_Settings", "api-feat-user-settings"],
  ["fix/--weird..name--", "api-fix-weird-name"],
  [`feat/${"a".repeat(LONG_BRANCH_LENGTH)}`, `api-feat-${"a".repeat(LONG_NAME_LENGTH)}`],
  [`feat/${"a".repeat(CUT_BRANCH_LENGTH)}/bbbb`, `api-feat-${"a".repeat(CUT_BRANCH_LENGTH)}`],
  ["Été/ça", "api-t-a"],
];
const UNNAMED_BRANCHES = ["next", "master", "", "_", "-", "Next", "master/"];

function probeAnswering(isUp: boolean): (url: string) => Promise<boolean> {
  return vi.fn<(url: string) => Promise<boolean>>().mockResolvedValue(isUp);
}

function onGitBranch(branch?: string): () => string | undefined {
  return vi.fn<() => string | undefined>().mockReturnValue(branch);
}

describe("the function name of a branch", () => {
  test.each(NAMED_BRANCHES)("%s is deployed as %s", (branch, name) => {
    expect(branchApiName(branch)).toBe(name);
  });

  test.each(UNNAMED_BRANCHES)("%j has no function of its own", (branch) => {
    expect(branchApiName(branch)).toBeUndefined();
  });
});

describe("the probe of a Cloud-API function", () => {
  test("a function that answers the preflight is up", async () => {
    const fetchFn = statusFetch(NO_CONTENT);

    await expect(probeCloudApi(PROBED_URL, fetchFn)).resolves.toBe(true);
    expect(fetchFn).toHaveBeenCalledWith(
      `${PROBED_URL}/cloud_api/auth/login`,
      expect.objectContaining({ method: "OPTIONS" }),
    );
  });

  test("a function that is not deployed is down", async () => {
    await expect(probeCloudApi(PROBED_URL, statusFetch(NOT_FOUND))).resolves.toBe(false);
  });

  test.each([FORBIDDEN, SERVER_ERROR])(
    "a function that answers %i fails the probe",
    async (status) => {
      await expect(probeCloudApi(PROBED_URL, statusFetch(status))).rejects.toThrow(PROBED_URL);
    },
  );

  test("a network error fails the probe", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));

    await expect(probeCloudApi(PROBED_URL, fetchFn)).rejects.toThrow(PROBED_URL);
  });

  test("a function that does not answer in time fails the probe", async () => {
    await expect(probeCloudApi(PROBED_URL, hangingFetch(), SHORT_TIMEOUT_MS)).rejects.toThrow(
      PROBED_URL,
    );
  });
});

describe("the Cloud-API url of the e2e tests", () => {
  test("the function of the branch is used when it answers", async () => {
    const probe = probeAnswering(true);

    await expect(
      resolveBranchCloudApiUrl(
        { ...ON_CI, GITHUB_HEAD_REF: "feat/User_Settings" },
        probe,
        onGitBranch(),
      ),
    ).resolves.toStrictEqual({ url: BRANCH_API_URL, probed: BRANCH_API_URL });
    expect(probe).toHaveBeenCalledWith(BRANCH_API_URL);
  });

  test("the default is kept when the function of the branch is not deployed", async () => {
    await expect(
      resolveBranchCloudApiUrl(
        { ...ON_CI, GITHUB_HEAD_REF: "feat/User_Settings" },
        probeAnswering(false),
        onGitBranch(),
      ),
    ).resolves.toStrictEqual({ probed: BRANCH_API_URL });
  });

  test("a probe that fails fails the resolution", async () => {
    const probe = vi.fn<(url: string) => Promise<boolean>>().mockRejectedValue(new Error("403"));

    await expect(
      resolveBranchCloudApiUrl(
        { ...ON_CI, GITHUB_HEAD_REF: "feat/User_Settings" },
        probe,
        onGitBranch(),
      ),
    ).rejects.toThrow("403");
  });

  test("nothing is probed outside CI", async () => {
    const probe = probeAnswering(true);

    await expect(
      resolveBranchCloudApiUrl({ GITHUB_HEAD_REF: "feat/User_Settings" }, probe, onGitBranch()),
    ).resolves.toStrictEqual({});
    expect(probe).not.toHaveBeenCalled();
  });

  test("a Cloud-API url already set is left alone", async () => {
    const probe = probeAnswering(true);

    await expect(
      resolveBranchCloudApiUrl(
        {
          ...ON_CI,
          GITHUB_HEAD_REF: "feat/User_Settings",
          NUXT_PUBLIC_CLOUD_API_URL: "http://localhost:5000",
        },
        probe,
        onGitBranch(),
      ),
    ).resolves.toStrictEqual({});
    expect(probe).not.toHaveBeenCalled();
  });

  test("an empty Cloud-API url counts as unset", async () => {
    const probe = probeAnswering(true);

    await expect(
      resolveBranchCloudApiUrl(
        { ...ON_CI, GITHUB_HEAD_REF: "feat/User_Settings", NUXT_PUBLIC_CLOUD_API_URL: "" },
        probe,
        onGitBranch(),
      ),
    ).resolves.toStrictEqual({ url: BRANCH_API_URL, probed: BRANCH_API_URL });
    expect(probe).toHaveBeenCalledWith(BRANCH_API_URL);
  });

  test("the next branch keeps the default", async () => {
    const probe = probeAnswering(true);

    await expect(
      resolveBranchCloudApiUrl({ ...ON_CI, GITHUB_HEAD_REF: "next" }, probe, onGitBranch()),
    ).resolves.toStrictEqual({});
    expect(probe).not.toHaveBeenCalled();
  });

  test("a pull request run names the branch with GITHUB_HEAD_REF, before the git branch", async () => {
    await expect(
      resolveBranchCloudApiUrl(
        { ...ON_CI, GITHUB_HEAD_REF: "feat/pr", GITHUB_REF_NAME: "123/merge" },
        probeAnswering(true),
        onGitBranch("feat/other"),
      ),
    ).resolves.toStrictEqual({ url: `${BASE_URL}/api-feat-pr`, probed: `${BASE_URL}/api-feat-pr` });
  });

  test("a run dispatched from another repo names the branch with the git branch", async () => {
    await expect(
      resolveBranchCloudApiUrl(
        { ...ON_CI, GITHUB_HEAD_REF: "", GITHUB_REF_NAME: "master" },
        probeAnswering(true),
        onGitBranch("feat/x"),
      ),
    ).resolves.toStrictEqual({ url: `${BASE_URL}/api-feat-x`, probed: `${BASE_URL}/api-feat-x` });
  });

  test("a push run on a detached HEAD names the branch with GITHUB_REF_NAME", async () => {
    await expect(
      resolveBranchCloudApiUrl(
        { ...ON_CI, GITHUB_HEAD_REF: "", GITHUB_REF_NAME: "feat/a" },
        probeAnswering(true),
        onGitBranch(),
      ),
    ).resolves.toStrictEqual({ url: `${BASE_URL}/api-feat-a`, probed: `${BASE_URL}/api-feat-a` });
  });
});

describe("the Cloud-API log line of the e2e tests", () => {
  test("a Cloud-API url in use is logged", () => {
    expect(cloudApiLogLine({ url: BRANCH_API_URL, probed: BRANCH_API_URL }, BRANCH_API_URL)).toBe(
      `Cloud-API: ${BRANCH_API_URL}`,
    );
  });

  test("a Cloud-API url set before the tests is logged", () => {
    expect(cloudApiLogLine({}, "http://localhost:5000")).toBe("Cloud-API: http://localhost:5000");
  });

  test("a function of the branch that is not deployed is logged", () => {
    expect(cloudApiLogLine({ probed: BRANCH_API_URL }, undefined)).toBe(
      `Cloud-API: ${BRANCH_API_URL} not deployed (404), default for the app version kept`,
    );
  });

  test("the default is logged when nothing was probed", () => {
    expect(cloudApiLogLine({}, undefined)).toBe("Cloud-API: default for the app version");
  });

  test("an empty Cloud-API url reads as unset", () => {
    expect(cloudApiLogLine({}, "")).toBe("Cloud-API: default for the app version");
  });
});

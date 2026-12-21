// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MICROSERVICES_TOKEN_ENV } from "@geode/opengeodeweb-front/server/utils/microservices_token.js";
import { consola } from "consola";

vi.setConfig({ testTimeout: 10_000 });

// A fresh module per test: the warning is given once per process
async function freshWarning(): Promise<() => void> {
  vi.resetModules();
  const { warnUnsharedDevToken } = await import("~~/utils/desktop_dev_token");
  return warnUnsharedDevToken;
}

describe("the instance token of the dev server", () => {
  beforeEach(() => {
    vi.spyOn(consola, "warn").mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test("warns once that quitting cannot stop the microservices without a shared token", async () => {
    vi.stubEnv(MICROSERVICES_TOKEN_ENV, undefined);
    const warnUnsharedDevToken = await freshWarning();

    warnUnsharedDevToken();
    warnUnsharedDevToken();

    expect(consola.warn).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining(MICROSERVICES_TOKEN_ENV),
    );
    expect(consola.warn).toHaveBeenCalledWith(expect.stringContaining("401"));
  });

  test.each(["", undefined])("treats the token %j as not set", async (value) => {
    vi.stubEnv(MICROSERVICES_TOKEN_ENV, value);
    const warnUnsharedDevToken = await freshWarning();

    warnUnsharedDevToken();

    expect(consola.warn).toHaveBeenCalledExactlyOnceWith(expect.any(String));
  });

  test("stays silent when the environment gives the token", async () => {
    vi.stubEnv(MICROSERVICES_TOKEN_ENV, "shared-token");
    const warnUnsharedDevToken = await freshWarning();

    warnUnsharedDevToken();

    expect(consola.warn).not.toHaveBeenCalled();
  });
});

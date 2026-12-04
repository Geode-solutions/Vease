// Node imports
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import linuxNoSandbox from "~~/node_scripts/linux_no_sandbox.js";

vi.setConfig({ testTimeout: 10_000 });

const EXECUTABLE_MODE = 0o755;
// Stands for the Electron binary: prints the arguments it receives, one per line
const ECHO_ARGS = '#!/bin/sh\nprintf "%s\\n" "$@"\n';

let appOutDir = "";

function runVease(...args: string[]): string[] {
  return execFileSync(path.join(appOutDir, "vease"), args, { encoding: "utf8" }).trim().split("\n");
}

describe("linux no-sandbox wrapper", () => {
  beforeEach(async () => {
    appOutDir = await fs.mkdtemp(path.join(os.tmpdir(), "vease-pack-"));
    await fs.writeFile(path.join(appOutDir, "vease"), ECHO_ARGS);
    await fs.chmod(path.join(appOutDir, "vease"), EXECUTABLE_MODE);
  });

  afterEach(async () => {
    await fs.rm(appOutDir, { recursive: true, force: true });
  });

  test.skipIf(process.platform === "win32")(
    "starts Electron without sandbox when chrome-sandbox is not setuid root",
    async () => {
      await fs.writeFile(path.join(appOutDir, "chrome-sandbox"), "");
      await fs.chmod(path.join(appOutDir, "chrome-sandbox"), EXECUTABLE_MODE);

      await linuxNoSandbox({
        appOutDir,
        electronPlatformName: "linux",
        packager: { executableName: "vease" },
      });

      expect(runVease("model.og_brep")).toStrictEqual(["--no-sandbox", "model.og_brep"]);
      await expect(fs.readFile(path.join(appOutDir, "vease.bin"), "utf8")).resolves.toBe(ECHO_ARGS);
    },
  );

  test("leaves other platforms untouched", async () => {
    await linuxNoSandbox({
      appOutDir,
      electronPlatformName: "win32",
      packager: { executableName: "vease" },
    });

    await expect(fs.readdir(appOutDir)).resolves.toStrictEqual(["vease"]);
  });
});

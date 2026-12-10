// Node imports
import { execFileSync } from "node:child_process";
import path from "node:path";

// Runs the wrapper written in appOutDir: it prints the arguments it passes to Electron, one per line
function runVease(appOutDir: string, ...args: string[]): string[] {
  return execFileSync(path.join(appOutDir, "vease"), args, { encoding: "utf8" }).trim().split("\n");
}

export { runVease };

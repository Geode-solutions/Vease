// The demo videos of the feature cards, recorded by .github/workflows/demo_videos.yml, put in public/features.
// Without them (no network, no release yet) the build goes on: the cards show their text only
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { consola } from "consola";

const VIDEOS_URL =
  "https://github.com/Geode-solutions/Vease/releases/download/demo-videos/features.tar.gz";
const TIMEOUT_MS = 60_000;
const publicDirectory = path.resolve(import.meta.dirname, "..", "public");

async function downloadVideos() {
  const response = await fetch(VIDEOS_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${VIDEOS_URL} answered ${response.status}`);
  }
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "vease-demos-"));
  try {
    fs.writeFileSync(
      path.join(directory, "features.tar.gz"),
      Buffer.from(await response.arrayBuffer()),
    );
    // A relative name: tar reads the C: of a Windows path as a host
    execFileSync("tar", ["-xzf", "features.tar.gz"], { cwd: directory });
    fs.cpSync(path.join(directory, "features"), path.join(publicDirectory, "features"), {
      recursive: true,
    });
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

async function downloadMissingVideos() {
  if (fs.existsSync(path.join(publicDirectory, "features"))) {
    consola.info("[DEMOS] public/features is already there");
    return;
  }
  try {
    await downloadVideos();
    consola.info("[DEMOS] Videos downloaded");
  } catch (error) {
    consola.warn("[DEMOS] The feature cards will have no video:", error);
  }
}

// oxlint-disable-next-line node/no-top-level-await -- CLI entry point, never loaded with require()
await downloadMissingVideos();

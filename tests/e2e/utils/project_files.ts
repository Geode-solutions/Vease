// Node imports
import { writeFile } from "node:fs/promises";

// Third party imports
import JSZip from "jszip";

const NEWER_PROJECT_VERSION = 99;

// A project saved by a newer app: its format is above the one this app supports
async function writeNewerProject(projectPath: string): Promise<void> {
  const zip = new JSZip();
  const snapshot = {
    projectVersion: NEWER_PROJECT_VERSION,
    app: { name: "Vease" },
    stores: {},
    extensions: {},
  };
  zip.file("snapshot.json", JSON.stringify(snapshot));
  // A project archive holds its database beside the snapshot
  zip.file("project.db", "");
  await writeFile(projectPath, await zip.generateAsync({ type: "nodebuffer" }));
}

export { NEWER_PROJECT_VERSION, writeNewerProject };

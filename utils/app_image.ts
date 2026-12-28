// Node imports
import fs from "node:fs";
import path from "node:path";

// The AppImage this process runs from. Child processes inherit APPIMAGE and APPDIR, so a portable
// Vease started from another AppImage has them too, but its executable is not inside APPDIR
function runningAppImage(): string | undefined {
  const { APPIMAGE: appImage = "", APPDIR: mountDir = "" } = process.env;
  if (appImage === "" || mountDir === "") {
    return undefined;
  }
  try {
    // The path of the executable has its symbolic links resolved, APPDIR may not
    const realMountDir = fs.realpathSync.native(mountDir);
    return process.execPath.startsWith(realMountDir + path.sep) ? appImage : undefined;
  } catch {
    return undefined;
  }
}

export { runningAppImage };

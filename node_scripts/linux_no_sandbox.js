import fs from "node:fs/promises";
import path from "node:path";

const EXECUTABLE_MODE = 0o755;

/*
 * Chromium's Linux sandbox needs unprivileged user namespaces or a chrome-sandbox helper owned
 * by root with the setuid bit. Neither the zip nor the AppImage can ship such a helper: whoever
 * extracts or mounts them owns it. Where user namespaces are restricted (Ubuntu 24.04 AppArmor),
 * Vease then aborts on startup, unless started with --no-sandbox.
 */
function wrapper(binary) {
  return `#!/bin/sh
here="$(dirname "$(readlink -f "$0")")"
sandbox="$here/chrome-sandbox"
if [ -u "$sandbox" ] && [ "$(stat -c %u "$sandbox")" = 0 ]; then
  exec "$here/${binary}" "$@"
fi
exec "$here/${binary}" --no-sandbox "$@"
`;
}

/**
 * Hook run by electron-builder after packing: on Linux, the Vease executable becomes a wrapper of the
 * Electron binary that disables the sandbox, unless an administrator made chrome-sandbox
 * setuid root.
 * @param {{ appOutDir: string, electronPlatformName: string, packager: { executableName: string } }} context
 */
export default async function linuxNoSandbox({ appOutDir, electronPlatformName, packager }) {
  if (electronPlatformName !== "linux") {
    return;
  }
  const executable = path.join(appOutDir, packager.executableName);
  const binary = `${packager.executableName}.bin`;
  await fs.rename(executable, path.join(appOutDir, binary));
  await fs.writeFile(executable, wrapper(binary));
  await fs.chmod(executable, EXECUTABLE_MODE);
}

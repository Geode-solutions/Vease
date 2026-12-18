const UNKNOWN_PLATFORM = "unknown";

// The platform reported to the Cloud API, from the browser
function getPlatform(): string {
  const platform = navigator.platform.trim();
  return platform === "" ? UNKNOWN_PLATFORM : platform;
}

export { getPlatform };

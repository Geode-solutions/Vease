import { useRuntimeConfig } from "#imports";

// The app server under test runs in this mode
function setServerMode(mode: string): void {
  useRuntimeConfig().public.MODE = mode;
}

export { setServerMode };

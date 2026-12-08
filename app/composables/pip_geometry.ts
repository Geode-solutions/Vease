import {
  type BrowserStorageKey,
  type UserSettingDefinition,
  type UserSettingKey,
  defineUserSetting,
  useUserSetting,
} from "@ogw_front/composables/user_setting";
import type { Ref } from "vue";
import { z } from "zod";

// Where a PiP window was left, and its size. Empty until it is first moved or resized
const pipPositionSchema = z.object({ x: z.number().optional(), y: z.number().optional() });
const pipSizeSchema = z.object({
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
});

type PipPosition = z.infer<typeof pipPositionSchema>;
type PipSize = z.infer<typeof pipSizeSchema>;

interface PipGeometrySettings {
  position: UserSettingDefinition<PipPosition>;
  size: UserSettingDefinition<PipSize>;
}

const declared = new Map<BrowserStorageKey, PipGeometrySettings>();

// `activity-pip` is kept as `activityPip` in the desktop settings.json
function camelCase(storageKey: BrowserStorageKey): UserSettingKey {
  return storageKey.replaceAll(/-(?<letter>[a-z])/gu, (_match, letter: string) =>
    letter.toUpperCase(),
  );
}

// The browser keeps the keys of the previous versions (`activity-pip-position`): their values stay
function pipGeometrySettings(storageKey: BrowserStorageKey): PipGeometrySettings {
  const existing = declared.get(storageKey);
  if (existing) {
    return existing;
  }
  const key = camelCase(storageKey);
  const settings = {
    position: defineUserSetting<PipPosition>({
      key: `${key}Position`,
      schema: pipPositionSchema,
      fallback: {},
      browserKey: `${storageKey}-position`,
    }),
    size: defineUserSetting<PipSize>({
      key: `${key}Size`,
      schema: pipSizeSchema,
      fallback: {},
      browserKey: `${storageKey}-size`,
    }),
  };
  declared.set(storageKey, settings);
  return settings;
}

// The position and size of a PiP window, kept across launches (user settings)
function usePipGeometry(storageKey: BrowserStorageKey): {
  position: Ref<PipPosition>;
  size: Ref<PipSize>;
} {
  const settings = pipGeometrySettings(storageKey);
  return { position: useUserSetting(settings.position), size: useUserSetting(settings.size) };
}

export type { PipPosition, PipSize };
export { usePipGeometry };

import { beforeEach } from "vitest";
import { createI18n } from "vue-i18n";
import english from "~~/i18n/locales/en.json" with { type: "json" };
import french from "~~/i18n/locales/fr.json" with { type: "json" };
import frontEnglish from "@geode/opengeodeweb-front/i18n/locales/en.json" with { type: "json" };
import frontFrench from "@geode/opengeodeweb-front/i18n/locales/fr.json" with { type: "json" };

const ENGLISH = "en";
const FRENCH = "fr";
const LOCALES = [
  { code: ENGLISH, name: "English" },
  { code: FRENCH, name: "Français" },
];

function merged<Front extends { features: object }, App extends { features: object }>(
  front: Front,
  app: App,
): Front & App {
  return { ...front, ...app, features: { ...front.features, ...app.features } };
}

// In the unit tests, the plugins of the Nuxt modules stop at the one of Firebase: the texts of the interface come from
// Here. Every test starts in English
// oxlint-disable-next-line vitest/require-top-level-describe -- global on purpose, like fail_on_vue_warnings.ts
beforeEach(() => {
  const i18n = createI18n({
    // oxlint-disable-next-line typescript/no-deprecated -- its default changes in vue-i18n 12, where it goes away
    legacy: false,
    locale: ENGLISH,
    fallbackLocale: ENGLISH,
    messages: { [ENGLISH]: merged(frontEnglish, english), [FRENCH]: merged(frontFrench, french) },
  }).global;
  Object.defineProperty(useNuxtApp(), "$i18n", {
    configurable: true,
    value: Object.assign(i18n, {
      locales: ref(LOCALES),
      setLocale: (locale: typeof ENGLISH | typeof FRENCH): void => {
        i18n.locale.value = locale;
      },
      loadLocaleMessages: (): void => undefined,
    }),
  });
});

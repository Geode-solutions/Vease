import { useLanguage } from "@ogw_front/composables/language";

export default defineNuxtPlugin(async () => {
  await useLanguage().applyStoredLanguage();
});

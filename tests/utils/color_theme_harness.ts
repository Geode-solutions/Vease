// Third party imports
import { DARK_THEME_NAME, LIGHT_THEME_NAME, THEMES } from "@geode/style";
import { createVuetify } from "vuetify";
import { defineComponent } from "vue";
import { mount } from "@vue/test-utils";

// Local imports
import { useColorTheme } from "@vease/composables/color_theme";

// The color theme composable, called in a component mounted with the brand themes (light by default)
function mountColorTheme(): ReturnType<typeof useColorTheme> {
  const vuetify = createVuetify({
    theme: {
      defaultTheme: LIGHT_THEME_NAME,
      themes: { [LIGHT_THEME_NAME]: THEMES.light, [DARK_THEME_NAME]: THEMES.dark },
    },
  });
  const holder: { api?: ReturnType<typeof useColorTheme> } = {};
  mount(
    defineComponent({
      setup() {
        holder.api = useColorTheme();
        return {};
      },
      template: "<div />",
    }),
    { global: { plugins: [vuetify] } },
  );
  if (holder.api === undefined) {
    throw new Error("useColorTheme was not called");
  }
  return holder.api;
}

export { mountColorTheme };

import type { Feature, FeatureId } from "@ogw_front/types/features";
import { LANGUAGE_CODES } from "@ogw_shared/languages";
import MiniSearch from "minisearch";
import type { SearchQuery } from "@ogw_front/types/ui";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";

// A share of the letters of a word: one typo in a word of 4 to 7 letters
const TYPOS = 0.2;
const MIN_LENGTH_WITH_TYPO = 4;
// A name says more about a feature than one of its keywords
const NAME_WEIGHT = 2;

type Word = string;

function withoutAccents(text: SearchQuery): SearchQuery {
  return text.normalize("NFD").replaceAll(/\p{Diacritic}/gu, "");
}

function plainWord(word: Word): Word {
  return withoutAccents(word.toLowerCase());
}

function wordsOf(text: SearchQuery): Word[] {
  return text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

function typosAllowed(word: Word): number | boolean {
  return word.length >= MIN_LENGTH_WITH_TYPO && TYPOS;
}

interface FeatureSearch {
  // The best matches first
  search: (query: SearchQuery) => Feature[];
}

// Finds the features by their name and keywords, in every language whatever the one of the interface
function useFeatureSearch(): FeatureSearch {
  const featuresStore = useFeaturesStore();
  const { featureText, loadEveryLanguage } = useFeatureTexts();
  const { t: translate } = useNuxtApp().$i18n;
  const languages = shallowRef<typeof LANGUAGE_CODES>([]);
  async function loadLanguages(): Promise<void> {
    await loadEveryLanguage();
    languages.value = LANGUAGE_CODES;
  }
  void loadLanguages();

  const index = computed(() => {
    const miniSearch = new MiniSearch<{ id: FeatureId; name: string; keywords: string }>({
      fields: ["name", "keywords"],
      processTerm: plainWord,
      searchOptions: {
        prefix: true,
        fuzzy: typosAllowed,
        boost: { name: NAME_WEIGHT },
      },
    });
    miniSearch.addAll(
      featuresStore.features.map((feature) => {
        const texts = languages.value.map((language) => featureText(feature, language));
        return {
          id: feature.id,
          name: texts.map(({ name }) => name).join(" "),
          keywords: texts.flatMap(({ keywords }) => keywords).join(" "),
        };
      }),
    );
    return miniSearch;
  });

  // The words of a question that say nothing about a feature: "how do I cut the model", "comment couper le modèle"
  const ignoredWords = computed(
    () =>
      new Set(
        languages.value.flatMap((locale) =>
          wordsOf(translate("featureSearch.ignoredWords", {}, { locale })).map((word) =>
            plainWord(word),
          ),
        ),
      ),
  );

  function searchedWord(word: Word): Word | undefined {
    const searched = plainWord(word);
    return ignoredWords.value.has(searched) ? undefined : searched;
  }

  // "model" says little in a question, but it may be all the user looks for
  function hasOnlyIgnoredWords(query: SearchQuery): boolean {
    return wordsOf(query).every((word) => ignoredWords.value.has(plainWord(word)));
  }

  function search(query: SearchQuery): Feature[] {
    const processTerm = hasOnlyIgnoredWords(query) ? plainWord : searchedWord;
    return index.value
      .search(query, { processTerm })
      .map(({ id }) => featuresStore.getFeature(String(id)))
      .filter((feature) => feature !== undefined);
  }

  return { search };
}

export { useFeatureSearch };

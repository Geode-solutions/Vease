import type { Feature, FeatureId } from "@ogw_front/types/features";
import MiniSearch from "minisearch";
import type { SearchQuery } from "@ogw_front/types/ui";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";

const LANGUAGES = ["en", "fr"] as const;
// A share of the letters of a word: one typo in a word of 4 to 7 letters
const TYPOS = 0.2;
const MIN_LENGTH_WITH_TYPO = 4;
// A name says more about a feature than one of its keywords
const NAME_WEIGHT = 2;
// The words of a question that say nothing about a feature: "how do I cut the model", "comment couper le modèle"
const IGNORED_WORDS = new Set(
  `a an the of to in on my i me do does how can what where is are it for with and or model
   un une le la les l de des du d en dans sur mon ma mes je j on me comment ou est ce que qu quoi quel quelle
   faire peut puis et avec pour par au aux modele`.split(/\s+/u),
);

type Word = string;

function withoutAccents(text: SearchQuery): SearchQuery {
  return text.normalize("NFD").replaceAll(/\p{Diacritic}/gu, "");
}

function plainWord(word: Word): Word {
  return withoutAccents(word.toLowerCase());
}

function searchedWord(word: Word): Word | undefined {
  const searched = plainWord(word);
  return IGNORED_WORDS.has(searched) ? undefined : searched;
}

// "model" says little in a question, but it may be all the user looks for
function hasOnlyIgnoredWords(query: SearchQuery): boolean {
  const words = query.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  return words.every((word) => IGNORED_WORDS.has(plainWord(word)));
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
  const languages = ref<readonly (typeof LANGUAGES)[number][]>([]);
  async function loadLanguages(): Promise<void> {
    await loadEveryLanguage();
    languages.value = LANGUAGES;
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

import "../loadEnv.js";

const languages = {
  es: {
    name: "Spanish",
    corpusPair: "en-es",
    indexDirName: ".index",
    dbFileName: "word-analysis.sqlite",
    noSenseHint: ", or compound-noun `de`",
    wordPattern: /[\p{L}\p{N}]+/gu,
    expandedFormPos: ["verb"],
    unexpandedPronouns: [] as string[],
    expandsAlternativeForms: false,
    adjectiveEnding: undefined,
    detailedInflection: false,
    splitsWords: false,
  },
  de: {
    name: "German",
    corpusPair: "de-en",
    indexDirName: ".index-de",
    dbFileName: "word-analysis.de.sqlite",
    noSenseHint: "",
    /** Keeps the clitic in "geht's" as its own word, "'s". */
    wordPattern: /'s(?![\p{L}\p{N}])|[\p{L}\p{N}]+/gu,
    expandedFormPos: ["verb", "noun", "adj", "det", "num", "pron"],
    /** Their forms carry their own meaning: "dir" is "to you", not "you". */
    unexpandedPronouns: ["der", "ich", "du", "er", "sie", "es", "wir", "ihr"],
    expandsAlternativeForms: true,
    adjectiveEnding: /(e|em|en|er|es)$/,
    /** Keeps every reading of a form ("geht": 3rd singular, 2nd plural) and shows them to the sense picker. */
    detailedInflection: true,
    splitsWords: true,
  },
  ko: {
    name: "Korean",
    corpusPair: "en-ko",
    indexDirName: ".index-ko",
    dbFileName: "word-analysis.ko.sqlite",
    noSenseHint: "",
    /** Unused: Kiwi segments Korean. */
    wordPattern: /[\p{L}\p{N}]+/gu,
    expandedFormPos: [] as string[],
    unexpandedPronouns: [] as string[],
    expandsAlternativeForms: false,
    adjectiveEnding: undefined,
    detailedInflection: false,
    splitsWords: false,
  },
};

export const languageCode = (process.env.CORPUS_LANGUAGE ??
  "es") as keyof typeof languages;

export const language = languages[languageCode];

import type { KaikkiEntry } from "./dictionaryDefinitions.js";

type Lookup = (word: string) => KaikkiEntry[];

const ignoredPos = new Set(["character", "syllable"]);
/** "allomorphic form of -은", "See the entry at -은", "See -어 (…) and -요" */
const crossReference =
  /^(post-|alternative ).*form of -|allomorphic form of -|^See |see the entry at/i;

/** Entries for a token of `segmentKorean`, or for a phrase of them such as "ㄹ 수 있다". */
export function koreanDictionaryEntries(word: string, lookup: Lookup) {
  const entries = [...new Set([word, ...headwordVariants(word)])]
    .flatMap((form) => [form, `-${form}`, `-${form}-`, `${form}-`])
    .flatMap(lookup);

  // "준비되다" is not listed, but "준비하다" or "준비" is.
  const [, noun] = /^(.+)(?:하|되|시키|당하|스럽|롭|답)다$/.exec(word) ?? [];
  const found =
    entries.length === 0 && noun
      ? [`${noun}하다`, noun].map(lookup).find(({ length }) => length > 0) ?? []
      : entries;

  return [...new Set(found.flatMap((entry) => followReferences(entry, lookup)))]
    .filter(({ pos }) => !ignoredPos.has(pos))
    // Skip inflected verbs such as "가", as Kiwi already gives "가다".
    .filter(
      ({ pos, word, senses }) =>
        !/^(verb|adj)$/.test(pos) || word.endsWith("다") || !senses[0]?.form_of,
    );
}

/** Listed spellings: "ㄹ 거 이다" → "을 것이다", "ㄴ지" → "은지", "죠" → "지". */
function headwordVariants(word: string) {
  const plain = word
    .replace(/ 거(?= |$)/, " 것")
    .replace("것 이다", "것이다")
    .replace(/(?<=.)요$/, "")
    .replace(/죠$/, "지");
  return [
    plain,
    plain.replace(/^ㄹ(?=.)/, "을"),
    plain.replace(/^ㄴ(?=.)/, "은"),
    plain.replace(/^ㄴ(?=.)/, "는"),
    plain.replace(/^ㄴ(?=다)/, ""),
  ];
}

function followReferences(entry: KaikkiEntry, lookup: Lookup): KaikkiEntry[] {
  const isReference = ({ glosses }: KaikkiEntry["senses"][number]) =>
    crossReference.test(glosses?.at(-1) ?? "");
  const targets = entry.senses
    .filter(isReference)
    .flatMap(({ glosses }) => glosses!.at(-1)!.match(/-[가-힣ㄱ-ㅎ]+/g) ?? [])
    .flatMap(lookup)
    .filter(({ pos, word }) => pos === entry.pos && word !== entry.word);
  return targets.length > 0
    ? [
        { ...entry, senses: entry.senses.filter((sense) => !isReference(sense)) },
        ...targets,
      ]
    : [entry];
}

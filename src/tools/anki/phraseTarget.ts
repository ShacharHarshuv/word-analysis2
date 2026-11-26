function normalizeForMatch(text: string) {
  return text.toLowerCase();
}

export function isMultiWordDictionaryTarget(dictionaryWord: string) {
  return dictionaryWord.includes(" ");
}

export function resolveDisplayTarget(
  surfaceHeadword: string,
  dictionaryWord: string,
  storedInflected: string,
) {
  if (!isMultiWordDictionaryTarget(dictionaryWord)) {
    return storedInflected;
  }
  const dict = dictionaryWord;
  const surface = storedInflected || surfaceHeadword;
  if (normalizeForMatch(dict).includes(normalizeForMatch(surface))) {
    return dict;
  }
  if (normalizeForMatch(dict).startsWith(normalizeForMatch(surfaceHeadword))) {
    return dict;
  }
  return dict;
}

export function lemmaForCard(displayTarget: string, dictionaryWord: string, partOfSpeech: string) {
  if (partOfSpeech === "phrase" || isMultiWordDictionaryTarget(dictionaryWord)) {
    return "";
  }
  if (normalizeForMatch(dictionaryWord) === normalizeForMatch(displayTarget)) {
    return "";
  }
  return dictionaryWord;
}

export function remarkMarkedSpanish(sentence: string, phrase: string) {
  if (!phrase.includes(" ")) {
    return sentence;
  }
  const plain = sentence.replace(/\*\*(.+?)\*\*/g, "$1");
  const idx = normalizeForMatch(plain).indexOf(normalizeForMatch(phrase));
  if (idx === -1) {
    return sentence;
  }
  const actual = plain.slice(idx, idx + phrase.length);
  const before = plain.slice(0, idx);
  const after = plain.slice(idx + phrase.length);
  return `${before}**${actual}**${after}`;
}

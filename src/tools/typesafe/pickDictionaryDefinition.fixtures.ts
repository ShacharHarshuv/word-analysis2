export const pickDictionaryDefinitionGoldenCases = [
  {
    name: "plaza — genitive de (of)",
    headword: "de",
    spanishMarked: "Al otro lado **de** la plaza.",
    english: "On the other side of the square.",
    expectSenseIndex: 1,
  },
  {
    name: "café de olla — compound (no separate EN word for de)",
    headword: "de",
    spanishMarked: "Me gusta el café **de** olla.",
    english: "I like pot coffee.",
    expectSenseIndex: 11,
  },
  {
    name: "sala de estar — compound (living room)",
    headword: "de",
    spanishMarked: "Estamos en la sala **de** estar.",
    english: "We're in the living room.",
    expectSenseIndex: 11,
  },
  {
    name: "antes de actuar — antes de (before)",
    headword: "de",
    spanishMarked: "Antes **de** actuar, piense en las consecuencias.",
    english: "Before acting, think about the consequences.",
    definitionHeadwords: ["de", "antes de"],
    expectDefinitionWord: "antes de",
  },
  {
    name: "acabo de regresar — acabar de (just / recently)",
    headword: "de",
    spanishMarked:
      "Acabo **de** regresar a Komori porque no puedo enfrentarme a mis problemas.",
    english: "I just came back to Komori because I can't face my problems.",
    definitionHeadwords: ["de", "acabo de", "de regresar"],
    expectDefinitionWord: "acabar de",
  },
];

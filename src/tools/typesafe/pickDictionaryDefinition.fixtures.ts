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
];

export function senseIdRouteParam(dictionaryDefinitionId: number | null) {
  return dictionaryDefinitionId == null ? "null" : String(dictionaryDefinitionId);
}

export function parseSenseIdRouteParam(param: string) {
  if (param === "null") {
    return null;
  }
  const id = Number(param);
  if (!Number.isInteger(id) || id < 0) {
    return undefined;
  }
  return id;
}

export function corpusSenseEstimatedCountDetailPath(
  headword: string,
  dictionaryDefinitionId: number | null,
) {
  return `/corpus-sense-estimated-counts/${encodeURIComponent(headword)}/${senseIdRouteParam(dictionaryDefinitionId)}`;
}

const markerPattern = /\*\*(.+?)\*\*/g;

export function MarkedSpanishText({ text }: { text: string }) {
  const parts: { key: string; bold?: string; text?: string }[] = [];
  let lastIndex = 0;
  let matchIndex = 0;

  for (const match of text.matchAll(markerPattern)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      parts.push({ key: `t-${matchIndex}`, text: text.slice(lastIndex, start) });
    }
    parts.push({ key: `b-${matchIndex}`, bold: match[1] });
    lastIndex = start + match[0].length;
    matchIndex += 1;
  }

  if (lastIndex < text.length) {
    parts.push({ key: `t-${matchIndex}`, text: text.slice(lastIndex) });
  }

  if (parts.length === 0) {
    return <>{text}</>;
  }

  return (
    <>
      {parts.map((part) =>
        part.bold != null ? (
          <strong key={part.key} className="font-semibold text-stone-900">
            {part.bold}
          </strong>
        ) : (
          <span key={part.key}>{part.text}</span>
        ),
      )}
    </>
  );
}

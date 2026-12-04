// Renders the small markdown subset used by agreement texts ("## " headings,
// "- " bullets, paragraphs) as React elements. No HTML is interpreted.

export function PlainDoc({ body }: { body: string }) {
  const blocks = body.trim().split(/\n\s*\n/);
  return (
    <div className="flex flex-col gap-4 text-sm leading-relaxed">
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (lines[0].startsWith("## ")) {
          const rest = lines.slice(1).join(" ").trim();
          return (
            <div key={i} className="flex flex-col gap-2">
              <h2 className="font-display text-lg font-semibold">{lines[0].slice(3)}</h2>
              {rest && (rest.startsWith("- ") ? <Bullets lines={lines.slice(1)} /> : <p>{rest}</p>)}
            </div>
          );
        }
        if (lines.every((l) => l.startsWith("- "))) return <Bullets key={i} lines={lines} />;
        return <p key={i}>{lines.join(" ")}</p>;
      })}
    </div>
  );
}

function Bullets({ lines }: { lines: string[] }) {
  return (
    <ul className="list-disc pl-5">
      {lines.filter((l) => l.startsWith("- ")).map((l, i) => (
        <li key={i}>{l.slice(2)}</li>
      ))}
    </ul>
  );
}

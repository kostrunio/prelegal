import type { FieldValue, Inline, NdaDocument } from "@/lib/nda/types";

/** The filled-in Mutual NDA as HTML, styled like a printed agreement. */
export function NdaPreview({ doc }: { doc: NdaDocument }) {
  return (
    <article
      aria-label="NDA preview"
      className="mx-auto max-w-[8.5in] bg-white px-10 py-12 font-serif text-[15px] leading-relaxed text-stone-900 shadow-sm ring-1 ring-stone-200 sm:px-16"
    >
      <h1 className="text-center text-2xl font-bold">{doc.title}</h1>
      <p className="mt-6">
        <InlineText runs={doc.intro} />
      </p>

      {doc.coverSections.map((section) => (
        <section key={section.heading} className="mt-5">
          <h2 className="text-base font-bold">{section.heading}</h2>
          {section.lines.map((line, i) => (
            <p key={i} className="mt-1 whitespace-pre-line">
              {line.label && <span className="font-semibold">{line.label}: </span>}
              <Value value={line.value} />
            </p>
          ))}
        </section>
      ))}

      <p className="mt-6">{doc.signingStatement}</p>
      <table className="mt-4 w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="w-1/4 border border-stone-300 p-2" />
            <th className="border border-stone-300 p-2">PARTY 1</th>
            <th className="border border-stone-300 p-2">PARTY 2</th>
          </tr>
        </thead>
        <tbody>
          {doc.signatureRows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="border border-stone-300 p-2 text-left font-semibold">
                {row.label}
              </th>
              {row.values.map((value, i) => (
                <td key={i} className="h-10 border border-stone-300 p-2 whitespace-pre-line">
                  <Value value={value} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-xs text-stone-600">
        <InlineText runs={doc.coverFooter} />
      </p>

      <h2 className="mt-12 border-t border-stone-300 pt-10 text-center text-xl font-bold">
        {doc.termsTitle}
      </h2>
      <ol className="mt-6 space-y-4">
        {doc.clauses.map((clause) => (
          <li key={clause.number} className="text-justify">
            {clause.number}. <strong>{clause.title}</strong>. <InlineText runs={clause.body} />
          </li>
        ))}
      </ol>
      <p className="mt-6 text-xs text-stone-600">
        <InlineText runs={doc.termsFooter} />
      </p>
    </article>
  );
}

/** A filled-in value; blanks are highlighted so the user can see what's left to fill in. */
function Value({ value }: { value: FieldValue }) {
  if (value === null) {
    return <span className="rounded bg-amber-100 px-1 font-sans text-sm text-amber-800">[blank]</span>;
  }
  return <>{value}</>;
}

function InlineText({ runs }: { runs: Inline[] }) {
  return runs.map((run, i) => {
    switch (run.kind) {
      case "strong":
        return <strong key={i}>{run.text}</strong>;
      case "term":
        // A term defined on the Cover Page, highlighted the way Common Paper does.
        return (
          <span key={i} className="font-semibold text-indigo-800">
            {run.text}
          </span>
        );
      case "link":
        return (
          <a key={i} href={run.href} target="_blank" rel="noreferrer" className="underline">
            {run.text}
          </a>
        );
      default:
        return <span key={i}>{run.text}</span>;
    }
  });
}

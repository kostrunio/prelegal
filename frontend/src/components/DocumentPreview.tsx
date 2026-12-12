import type { Clause, FieldValue, FilledDocument, Inline } from "@/lib/documents/types";

/** The filled-in agreement as HTML, styled like a printed agreement. */
export function DocumentPreview({ doc }: { doc: FilledDocument }) {
  return (
    <article
      aria-label="Document preview"
      className="mx-auto max-w-[8.5in] bg-white px-10 py-12 font-serif text-[15px] leading-relaxed text-stone-900 shadow-sm ring-1 ring-stone-200 sm:px-16"
    >
      <h1 className="text-center text-2xl font-bold">{doc.title}</h1>
      <p className="mt-2 text-center text-sm font-semibold tracking-wide text-stone-500">COVER PAGE</p>
      <p className="mt-6">{doc.intro}</p>

      <h2 className="mt-6 text-base font-bold">Key Terms</h2>
      <dl aria-label="Key terms" className="mt-2 space-y-2">
        {doc.keyTerms.map((term) => (
          <div key={term.name}>
            <dt className="inline font-semibold text-navy">{term.name}: </dt>
            <dd className="inline whitespace-pre-line">
              <Value value={term.value} />
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-6">By signing this Cover Page, each party agrees to enter into this {doc.title}.</p>
      <table className="mt-4 w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="w-1/4 border border-stone-300 p-2" />
            {doc.parties.map((party) => (
              <th key={party} className="border border-stone-300 p-2 uppercase">
                {party}
              </th>
            ))}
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
      <p className="mt-4 text-xs text-stone-600">{doc.coverFooter}</p>

      <h2 className="mt-12 border-t border-stone-300 pt-10 text-center text-xl font-bold">
        {doc.termsTitle}
      </h2>
      <Clauses clauses={doc.clauses} />
      {doc.termsFooter && (
        <p className="mt-6 text-xs text-stone-600">
          <InlineText runs={doc.termsFooter} />
        </p>
      )}
    </article>
  );
}

function Clauses({ clauses }: { clauses: Clause[] }) {
  return (
    <ol className="mt-3 space-y-3">
      {clauses.map((clause) => (
        <li key={clause.label} className="text-justify">
          <span className="font-semibold">{clause.label}</span> <InlineText runs={clause.body} />
          {clause.children.length > 0 && (
            <div className="pl-6">
              <Clauses clauses={clause.children} />
            </div>
          )}
        </li>
      ))}
    </ol>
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
          <span key={i} className="font-semibold text-navy">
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

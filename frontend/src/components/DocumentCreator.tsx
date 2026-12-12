"use client";

import { useState, useSyncExternalStore } from "react";
import type { ChatTurn } from "@/lib/chat";
import { buildDocument, countBlanks, pdfFileName, todayIso } from "@/lib/documents/build";
import type { DocumentTemplate, FieldValues } from "@/lib/documents/types";
import { DocumentChat } from "./DocumentChat";
import { DocumentPreview } from "./DocumentPreview";

const noSubscription = () => () => {};

/**
 * Today's date, read only in the browser: on the server it is "" so the page can be
 * prerendered, and the user's own time zone decides what "today" is.
 */
function useToday(): string {
  return useSyncExternalStore(noSubscription, () => todayIso(), () => "");
}

/** The AI chat, and the live preview of the document it is filling in, side by side. */
export function DocumentCreator({ templates }: { templates: DocumentTemplate[] }) {
  const today = useToday();
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [values, setValues] = useState<FieldValues>({});
  const template = templates.find((t) => t.spec.id === documentId);

  function handleTurn(turn: ChatTurn) {
    setDocumentId(turn.documentId);
    setValues(turn.fields);
  }

  return (
    <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(22rem,28rem)_1fr] lg:grid-rows-1">
      <aside className="flex h-[70dvh] flex-col border-stone-200 bg-white px-6 py-8 lg:h-auto lg:min-h-0 lg:border-r">
        <h2 className="text-lg font-semibold text-navy">Chat with the assistant</h2>
        <p className="mt-1 mb-4 text-sm text-stone-600">
          Tell the assistant what you need in your own words. The agreement on the right fills
          in as you go.
        </p>
        <DocumentChat documentId={documentId} values={values} today={today} onTurn={handleTurn} />
      </aside>

      <section className="bg-stone-100 px-4 py-8 sm:px-8 lg:overflow-y-auto">
        {template ? (
          <FilledPreview key={template.spec.id} template={template} values={values} />
        ) : (
          <SupportedDocuments templates={templates} />
        )}
      </section>
    </div>
  );
}

function FilledPreview({ template, values }: { template: DocumentTemplate; values: FieldValues }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const doc = buildDocument(template, values);
  const blanks = countBlanks(doc);

  async function handleDownload() {
    setDownloading(true);
    setError(null);
    try {
      // Loaded on demand: the PDF renderer is large and only needed for downloads.
      const [{ pdf }, { DocumentPdf }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("./DocumentPdf"),
      ]);
      const blob = await pdf(<DocumentPdf doc={doc} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = pdfFileName(doc);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      console.error(e);
      setError("The PDF could not be created. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <div className="mx-auto mb-6 flex max-w-[8.5in] flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-600" aria-live="polite">
          {blanks === 0
            ? "All fields are filled in."
            : `${blanks} ${blanks === 1 ? "field is" : "fields are"} still blank.`}
        </p>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="rounded-md bg-secondary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 disabled:cursor-wait disabled:opacity-60"
        >
          {downloading ? "Preparing PDF…" : "Download PDF"}
        </button>
        {error && (
          <p role="alert" className="w-full text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
      <DocumentPreview doc={doc} />
    </>
  );
}

/** Shown until a document is chosen: what the assistant can draft. */
function SupportedDocuments({ templates }: { templates: DocumentTemplate[] }) {
  return (
    <div className="mx-auto max-w-2xl">
      <h2 className="text-lg font-semibold text-navy">Documents the assistant can draft</h2>
      <ul aria-label="Supported documents" className="mt-4 grid gap-3 sm:grid-cols-2">
        {templates.map(({ spec }) => (
          <li key={spec.id} className="rounded-lg border-l-4 border-primary bg-white p-4 shadow-sm">
            <p className="font-semibold text-navy">{spec.name}</p>
            <p className="mt-1 text-sm text-stone-600">{spec.description}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

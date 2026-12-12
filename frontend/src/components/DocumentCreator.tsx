"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getDocument, saveDocument, type SavedDocument } from "@/lib/api";
import type { ChatMessage, ChatTurn } from "@/lib/chat";
import { buildDocument, countBlanks, pdfFileName, todayIso } from "@/lib/documents/build";
import type { DocumentTemplate, FieldValues } from "@/lib/documents/types";
import { Disclaimer } from "./Disclaimer";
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

type SaveStatus = "unsaved" | "saved" | "failed";

/** A new document, or the saved one named by ?id=, ready to continue. */
export function DocumentCreator({ templates }: { templates: DocumentTemplate[] }) {
  const id = useSearchParams().get("id");
  if (!id) return <Creator key="new" templates={templates} saved={null} />;
  return <OpenSaved key={id} id={id} templates={templates} />;
}

function OpenSaved({ id, templates }: { id: string; templates: DocumentTemplate[] }) {
  const [saved, setSaved] = useState<SavedDocument | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getDocument(id).then(setSaved, () => setFailed(true));
  }, [id]);

  if (failed) {
    return (
      <p role="alert" className="px-6 py-10 text-sm text-red-700">
        This document could not be opened.
      </p>
    );
  }
  if (!saved) return <p className="px-6 py-10 text-sm text-muted">Opening your document…</p>;
  return <Creator templates={templates} saved={saved} />;
}

/**
 * The AI chat, and the live preview of the document it is filling in, side by side.
 * Whenever a reply leaves the document with no blanks, it is saved to the user's documents.
 */
function Creator({ templates, saved }: { templates: DocumentTemplate[]; saved: SavedDocument | null }) {
  const today = useToday();
  const router = useRouter();
  const [documentId, setDocumentId] = useState<string | null>(saved?.documentId ?? null);
  const [values, setValues] = useState<FieldValues>(saved?.fields ?? {});
  const [savedId, setSavedId] = useState<number | null>(saved?.id ?? null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(saved ? "saved" : "unsaved");
  const template = templates.find((t) => t.spec.id === documentId);

  async function handleTurn(turn: ChatTurn, messages: ChatMessage[]) {
    // Another document type is a new document: it is never saved over the previous one.
    const id = turn.documentId === documentId ? savedId : null;
    setDocumentId(turn.documentId);
    setValues(turn.fields);
    setSavedId(id);
    if (id === null) setSaveStatus("unsaved");
    const chosen = templates.find((t) => t.spec.id === turn.documentId);
    if (!chosen || countBlanks(buildDocument(chosen, turn.fields)) > 0) return;
    try {
      const document = await saveDocument(
        { documentId: chosen.spec.id, fields: turn.fields, messages },
        id,
      );
      setSaveStatus("saved");
      // A new document gets its own address: a refresh reopens it, and "New document" starts afresh.
      if (id === null) router.replace(`/create/?id=${document.id}`);
    } catch (e) {
      console.error(e);
      setSaveStatus("failed");
    }
  }

  return (
    <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(22rem,28rem)_1fr] lg:grid-rows-1">
      <aside className="flex h-[70dvh] flex-col border-stone-200 bg-white px-6 py-8 lg:h-auto lg:min-h-0 lg:border-r">
        <h1 className="text-lg font-semibold text-navy">Document creator</h1>
        <p className="mt-1 mb-4 text-sm text-stone-600">
          Tell the assistant what you need in your own words. The agreement on the right fills
          in as you go.
        </p>
        <DocumentChat
          initialMessages={saved?.messages}
          documentId={documentId}
          values={values}
          today={today}
          onTurn={handleTurn}
        />
      </aside>

      <section className="bg-stone-100 px-4 py-8 sm:px-8 lg:overflow-y-auto">
        {template ? (
          <FilledPreview key={template.spec.id} template={template} values={values} saveStatus={saveStatus} />
        ) : (
          <SupportedDocuments templates={templates} />
        )}
      </section>
    </div>
  );
}

/** Whether, and which version of, the document is in the user's documents. */
function saveMessage(status: SaveStatus, blanks: number): string {
  if (status === "failed") return "The document could not be saved. Send another message to try again.";
  if (status === "unsaved") return "It is saved to My documents once every field is filled in.";
  return blanks === 0 ? "Saved to My documents." : "Your last complete version is in My documents.";
}

function FilledPreview({
  template,
  values,
  saveStatus,
}: {
  template: DocumentTemplate;
  values: FieldValues;
  saveStatus: SaveStatus;
}) {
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
        <div aria-live="polite" className="text-sm">
          <p className="text-stone-700">
            {blanks === 0
              ? "All fields are filled in."
              : `${blanks} ${blanks === 1 ? "field is" : "fields are"} still blank.`}
          </p>
          <p className={saveStatus === "failed" ? "text-red-700" : "text-muted"}>
            {saveMessage(saveStatus, blanks)}
          </p>
        </div>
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
      <Disclaimer className="mx-auto mb-6 max-w-[8.5in]" />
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

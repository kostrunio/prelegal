"use client";

import { useState, useSyncExternalStore } from "react";
import { buildNda, countBlanks, defaultFormValues, pdfFileName, todayIso } from "@/lib/nda/build";
import type { NdaFormValues, NdaTemplate } from "@/lib/nda/types";
import { NdaChat } from "./NdaChat";
import { NdaPreview } from "./NdaPreview";

const noSubscription = () => () => {};

/**
 * Today's date, read only in the browser: on the server it is "" so the page can be
 * prerendered, and the user's own time zone decides what "today" is.
 */
function useToday(): string {
  return useSyncExternalStore(noSubscription, () => todayIso(), () => "");
}

/** The AI chat and the live preview of the filled-in Mutual NDA, side by side. */
export function NdaCreator({ template }: { template: NdaTemplate }) {
  const today = useToday();
  const [values, setValues] = useState<NdaFormValues>(() => defaultFormValues());
  // Until the AI first updates the fields, the Effective Date follows today's date.
  const [edited, setEdited] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = edited ? values : { ...values, effectiveDate: today };
  const doc = buildNda(template, current);
  const blanks = countBlanks(doc);

  function handleChange(next: NdaFormValues) {
    setValues(next);
    setEdited(true);
  }

  async function handleDownload() {
    setDownloading(true);
    setError(null);
    try {
      // Loaded on demand: the PDF renderer is large and only needed for downloads.
      const [{ pdf }, { NdaPdf }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("./NdaPdf"),
      ]);
      const blob = await pdf(<NdaPdf doc={doc} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = pdfFileName(current);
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
    <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(22rem,28rem)_1fr] lg:grid-rows-1">
      <aside className="flex h-[70dvh] flex-col border-stone-200 bg-white px-6 py-8 lg:h-auto lg:min-h-0 lg:border-r">
        <h2 className="text-lg font-semibold text-navy">Chat with the assistant</h2>
        <p className="mt-1 mb-4 text-sm text-stone-600">
          Answer the questions in your own words. The agreement on the right fills in as you go.
        </p>
        <NdaChat values={current} today={today} onFieldsChange={handleChange} />
      </aside>

      <section className="bg-stone-100 px-4 py-8 sm:px-8 lg:overflow-y-auto">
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
        <NdaPreview doc={doc} />
      </section>
    </div>
  );
}

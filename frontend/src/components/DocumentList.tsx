"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listDocuments, type DocumentSummary } from "@/lib/api";
import type { DocumentSpec } from "@/lib/documents/types";

/** When a document was last saved, in the user's locale; the server stores UTC. */
function formatSaved(updatedAt: string): string {
  return new Date(`${updatedAt.replace(" ", "T")}Z`).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** The user's saved documents, newest first, each linking back to its chat. */
export function DocumentList({ specs }: { specs: DocumentSpec[] }) {
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listDocuments().then(setDocuments, () => setError("Your documents could not be loaded."));
  }, []);

  if (error) {
    return (
      <p role="alert" className="mt-8 text-sm text-red-700">
        {error}
      </p>
    );
  }
  if (!documents) return <p className="mt-8 text-sm text-muted">Loading your documents…</p>;
  if (documents.length === 0) return <EmptyState />;

  return (
    <ul aria-label="Saved documents" className="mt-8 divide-y divide-stone-200 rounded-lg bg-white shadow-sm ring-1 ring-stone-200">
      {documents.map((document) => {
        const spec = specs.find((s) => s.id === document.documentId)!;
        const parties = spec.parties.map((party) => document.fields[party.role] || party.role);
        return (
          <li key={document.id}>
            <Link
              href={`/create/?id=${document.id}`}
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 hover:bg-stone-50"
            >
              <span>
                <span className="block font-semibold text-navy">{spec.name}</span>
                <span className="block text-sm text-stone-600">{parties.join(" and ")}</span>
              </span>
              <span className="text-sm text-muted">Saved {formatSaved(document.updatedAt)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function EmptyState() {
  return (
    <div className="mt-8 rounded-lg border-2 border-dashed border-stone-300 px-6 py-14 text-center">
      <p className="font-semibold text-navy">No documents yet</p>
      <p className="mt-1 text-sm text-stone-600">
        Chat with the assistant to draft your first agreement.
      </p>
      <Link
        href="/create/"
        className="mt-6 inline-block rounded-md bg-secondary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-90"
      >
        New document
      </Link>
    </div>
  );
}

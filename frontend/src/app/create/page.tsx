import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { DocumentCreator } from "@/components/DocumentCreator";
import { SignedIn } from "@/components/SignedIn";
import { loadTemplates } from "@/lib/documents/template";

export const metadata: Metadata = {
  title: "Document creator | Prelegal",
  description: "Draft Common Paper legal agreements with an AI assistant and download them as PDFs.",
};

export default async function CreatePage() {
  const templates = await loadTemplates();

  return (
    <SignedIn>
      <div className="flex flex-1 flex-col lg:h-dvh lg:flex-none">
        <AppHeader />
        <main className="flex min-h-0 flex-1 flex-col">
          {/* The saved document to open comes from ?id=, known only in the browser. */}
          <Suspense>
            <DocumentCreator templates={templates} />
          </Suspense>
        </main>
      </div>
    </SignedIn>
  );
}

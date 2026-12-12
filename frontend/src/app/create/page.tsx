import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { DocumentCreator } from "@/components/DocumentCreator";
import { loadTemplates } from "@/lib/documents/template";

export const metadata: Metadata = {
  title: "Document creator | Prelegal",
  description: "Draft Common Paper legal agreements with an AI assistant and download them as PDFs.",
};

export default async function CreatePage() {
  const templates = await loadTemplates();

  return (
    <div className="flex flex-1 flex-col lg:h-dvh lg:flex-none">
      <AppHeader title="Document creator" />
      <main className="flex min-h-0 flex-1 flex-col">
        <DocumentCreator templates={templates} />
      </main>
    </div>
  );
}

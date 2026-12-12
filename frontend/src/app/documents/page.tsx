import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { Disclaimer } from "@/components/Disclaimer";
import { DocumentList } from "@/components/DocumentList";
import { SignedIn } from "@/components/SignedIn";
import { loadTemplates } from "@/lib/documents/template";

export const metadata: Metadata = {
  title: "My documents | Prelegal",
  description: "The legal agreements you have drafted with Prelegal.",
};

export default async function DocumentsPage() {
  const specs = (await loadTemplates()).map((template) => template.spec);

  return (
    <SignedIn>
      <AppHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <h1 className="text-2xl font-semibold text-navy">My documents</h1>
        <p className="mt-1 text-sm text-stone-600">
          Agreements are saved here once every field is filled in.
        </p>
        <Disclaimer className="mt-6" />
        <DocumentList specs={specs} />
      </main>
    </SignedIn>
  );
}

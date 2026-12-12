import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { NdaCreator } from "@/components/NdaCreator";
import { loadNdaTemplate } from "@/lib/nda/template";

export const metadata: Metadata = {
  title: "Mutual NDA creator | Prelegal",
  description: "Fill in the Common Paper Mutual NDA and download it as a PDF.",
};

export default async function NdaPage() {
  const template = await loadNdaTemplate();

  return (
    <div className="flex flex-1 flex-col lg:h-dvh lg:flex-none">
      <AppHeader title="Mutual NDA creator" />
      <main className="flex min-h-0 flex-1 flex-col">
        <NdaCreator template={template} />
      </main>
    </div>
  );
}

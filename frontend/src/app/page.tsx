import { NdaCreator } from "@/components/NdaCreator";
import { loadNdaTemplate } from "@/lib/nda/template";

export default async function Home() {
  const template = await loadNdaTemplate();

  return (
    <>
      <header className="border-b border-stone-200 bg-white px-6 py-4">
        <p className="text-sm font-semibold tracking-wide text-indigo-700">Prelegal</p>
        <h1 className="text-xl font-semibold">Mutual NDA creator</h1>
      </header>
      <main className="flex flex-1 flex-col">
        <NdaCreator template={template} />
      </main>
    </>
  );
}

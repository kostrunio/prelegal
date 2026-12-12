import Link from "next/link";

/** The top bar shown inside the platform, with the product name and a sign-out link. */
export function AppHeader({ title }: { title: string }) {
  return (
    <header className="flex items-center justify-between border-b-4 border-accent bg-white px-6 py-4">
      <div>
        <p className="text-sm font-semibold tracking-wide text-primary">Prelegal</p>
        <h1 className="text-xl font-semibold text-navy">{title}</h1>
      </div>
      <Link href="/" className="text-sm font-medium text-muted hover:text-navy">
        Sign out
      </Link>
    </header>
  );
}

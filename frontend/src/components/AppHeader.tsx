"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut } from "@/lib/api";
import { Logo } from "./Logo";
import { useUser } from "./SignedIn";

const LINKS = [
  { href: "/documents/", label: "My documents" },
  { href: "/create/", label: "New document" },
];

/** The top bar inside the platform: the product, its pages, and the signed-in user. */
export function AppHeader() {
  const user = useUser();
  const router = useRouter();
  // An open saved document (/create/?id=) belongs to My documents, not New document.
  const pathname = usePathname();
  const current = useSearchParams().has("id") ? "/documents/" : pathname;

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 px-6 py-3">
        <Link href="/documents/" aria-label="Prelegal home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex gap-1">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={current === href ? "page" : undefined}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100 hover:text-navy aria-[current=page]:bg-primary/10 aria-[current=page]:text-navy"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <span className="hidden text-sm text-muted sm:inline">{user.email}</span>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-md border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-700 hover:border-navy hover:text-navy"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

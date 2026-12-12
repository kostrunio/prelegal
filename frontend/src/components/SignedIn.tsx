"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { currentUser, type User } from "@/lib/api";

const UserContext = createContext<User | null>(null);

/** The signed-in user, inside <SignedIn>. */
export function useUser(): User {
  return useContext(UserContext) as User;
}

/** Renders its children once the user is known; sends signed-out visitors to sign in. */
export function SignedIn({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    currentUser().then(setUser, () => router.replace("/"));
  }, [router]);

  if (!user) return null;
  return <UserContext value={user}>{children}</UserContext>;
}

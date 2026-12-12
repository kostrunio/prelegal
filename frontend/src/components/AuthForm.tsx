"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authenticate, type AuthMode } from "@/lib/api";

const inputClass =
  "mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30";

const COPY: Record<AuthMode, { heading: string; submit: string; switchPrompt: string; switchLabel: string }> = {
  signin: {
    heading: "Sign in",
    submit: "Sign in",
    switchPrompt: "New to Prelegal?",
    switchLabel: "Create an account",
  },
  signup: {
    heading: "Create your account",
    submit: "Create account",
    switchPrompt: "Already have an account?",
    switchLabel: "Sign in",
  },
};

/** Signs a user in, or registers a new one, then opens their documents. */
export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const copy = COPY[mode];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      await authenticate(mode, String(form.get("email")), String(form.get("password")));
      router.push("/documents/");
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  }

  function switchMode() {
    setMode(mode === "signin" ? "signup" : "signin");
    setError(null);
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-navy">{copy.heading}</h1>
      <p className="mt-2 mb-6 text-sm text-stone-600">
        {mode === "signin"
          ? "Welcome back. Pick up where you left off."
          : "Start drafting agreements in minutes."}
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-navy">Email</span>
          <input type="email" name="email" required autoComplete="email" className={inputClass} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-navy">Password</span>
          <input
            type="password"
            name="password"
            required
            minLength={mode === "signup" ? 8 : undefined}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            className={inputClass}
          />
          {mode === "signup" && <span className="mt-1 block text-xs text-muted">At least 8 characters.</span>}
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-secondary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 disabled:opacity-60"
        >
          {copy.submit}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-stone-600">
        {copy.switchPrompt}{" "}
        <button type="button" onClick={switchMode} className="font-semibold text-primary hover:underline">
          {copy.switchLabel}
        </button>
      </p>
    </div>
  );
}

import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm rounded-xl border-t-4 border-accent bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold tracking-wide text-primary">Prelegal</p>
        <h1 className="mt-1 text-2xl font-semibold text-navy">Sign in</h1>
        <p className="mt-2 mb-6 text-sm text-muted">Draft common legal agreements in minutes.</p>
        <LoginForm />
      </div>
    </main>
  );
}

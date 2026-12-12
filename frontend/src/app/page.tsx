import { AuthForm } from "@/components/AuthForm";
import { DISCLAIMER } from "@/components/Disclaimer";
import { Logo } from "@/components/Logo";

const FEATURES = [
  "Describe what you need in plain words; the assistant picks the agreement.",
  "Eleven Common Paper templates, from NDAs to data processing agreements.",
  "Watch the agreement fill in live, then download it as a PDF.",
  "Every finished document is saved, ready to reopen and revise.",
];

export default function AuthPage() {
  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <section className="flex flex-col justify-between gap-10 bg-navy px-8 py-10 text-white sm:px-14 lg:py-14">
        <Logo inverted />
        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-tight sm:text-4xl">
            Draft legal agreements <span className="text-accent">in minutes</span>, not days.
          </h2>
          <ul className="mt-8 space-y-4 text-sm text-white/80">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex gap-3">
                <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />
                {feature}
              </li>
            ))}
          </ul>
        </div>
        <p className="max-w-md text-xs text-white/50">{DISCLAIMER}</p>
      </section>
      <section className="flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-sm">
          <AuthForm />
        </div>
      </section>
    </main>
  );
}

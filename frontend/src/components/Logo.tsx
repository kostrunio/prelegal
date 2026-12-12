/** The Prelegal wordmark: a yellow seal and the product name. */
export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className="grid size-7 place-items-center rounded-md bg-accent font-serif text-base font-bold text-navy"
      >
        P
      </span>
      <span className={`text-lg font-semibold tracking-tight ${inverted ? "text-white" : "text-navy"}`}>
        Prelegal
      </span>
    </span>
  );
}

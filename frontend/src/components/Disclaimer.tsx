/** The notice shown wherever documents are drafted or listed. */
export const DISCLAIMER =
  "Draft only. Documents created with Prelegal are drafts, not legal advice, and should be reviewed by a qualified lawyer before use.";

export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <p
      role="note"
      aria-label="Disclaimer"
      className={`rounded-md border border-accent/40 bg-accent/10 px-4 py-2 text-sm text-stone-700 ${className}`}
    >
      {DISCLAIMER}
    </p>
  );
}

import type { WordCount } from "@/lib/bip39";

type Props = {
  words: string[];
  wordCount: WordCount;
  /** Bumped on each roll so the stagger animation restarts. */
  gen: number;
  onWordCountChange: (n: WordCount) => void;
};

/** The word-count toggle plus the numbered grid of generated words. */
export function WordGrid({ words, wordCount, gen, onWordCountChange }: Props) {
  return (
    <>
      <div
        role="radiogroup"
        aria-label="Phrase length"
        className="mt-3 inline-flex w-full rounded-full border border-input bg-muted/60 p-1 sm:w-auto"
      >
        {([12, 24] as WordCount[]).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            onClick={() => onWordCountChange(n)}
            aria-checked={wordCount === n}
            className={`flex-1 whitespace-nowrap rounded-full px-4 py-2 text-xs font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:flex-none ${
              wordCount === n
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {n} words · {n === 24 ? "256" : "128"}-bit
          </button>
        ))}
      </div>

      <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {words.map((w, i) => (
          <li
            key={`${gen}-${i}`}
            style={{ animationDelay: `${i * 25}ms`, animationFillMode: "backwards" }}
            className="group flex animate-fade-in items-center gap-2 rounded-xl border border-border bg-background px-2.5 py-2.5 transition-colors duration-200 hover:border-brand/60 sm:px-3"
          >
            <span
              aria-hidden="true"
              className="grid size-5 shrink-0 place-items-center rounded-md bg-muted text-[10px] font-semibold tabular-nums text-muted-foreground transition-colors group-hover:bg-brand group-hover:text-brand-foreground"
            >
              {i + 1}
            </span>
            <span className="min-w-0 truncate text-sm font-medium tracking-tight text-foreground sm:text-base">
              {w}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

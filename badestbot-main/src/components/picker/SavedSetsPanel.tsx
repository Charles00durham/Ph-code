import type { SavedSet } from "@/lib/saved-sets";

export type { SavedSet };


type Props = {
  saved: SavedSet[];
  visibleSaved: SavedSet[];
  pagedSaved: SavedSet[];
  favoriteCount: number;
  onlyFavorites: boolean;
  showSaved: boolean;
  savedPage: number;
  totalSavedPages: number;
  onToggleShow: () => void;
  onToggleOnlyFavorites: () => void;
  onDownloadAll: () => void;
  onToggleFavorite: (id: string) => void;
  onLoad: (words: string[]) => void;
  onDelete: (id: string) => void;
  onPageChange: (page: number) => void;
};

const btn =
  "inline-flex min-h-9 items-center rounded-full border border-input px-3 py-1.5 text-xs font-medium transition-all duration-200 hover:bg-accent active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** Collapsible saved-sets list with favorites filter, export and pagination. */
export function SavedSetsPanel({
  saved,
  visibleSaved,
  pagedSaved,
  favoriteCount,
  onlyFavorites,
  showSaved,
  savedPage,
  totalSavedPages,
  onToggleShow,
  onToggleOnlyFavorites,
  onDownloadAll,
  onToggleFavorite,
  onLoad,
  onDelete,
  onPageChange,
}: Props) {
  if (saved.length === 0) return null;

  return (
    <>
      <button
        type="button"
        onClick={onToggleShow}
        aria-expanded={showSaved}
        aria-controls="saved-sets-panel"
        className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-input bg-background py-2.5 text-sm font-medium text-foreground transition-all duration-200 hover:bg-accent active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <span>Saved sets</span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
          {saved.length}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`size-4 text-muted-foreground transition-transform duration-200 ${showSaved ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {showSaved && (
        <div id="saved-sets-panel" className="animate-fade-in">
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <span className="text-xs text-muted-foreground">
              {saved.length} set{saved.length === 1 ? "" : "s"}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleOnlyFavorites}
                aria-pressed={onlyFavorites}
                className={`${btn} ${
                  onlyFavorites
                    ? "border-brand bg-brand text-brand-foreground hover:bg-brand"
                    : "bg-background text-muted-foreground"
                }`}
              >
                <span aria-hidden="true" className="mr-1">
                  ★
                </span>
                Favorites {favoriteCount > 0 ? `(${favoriteCount})` : ""}
              </button>
              <button
                type="button"
                onClick={onDownloadAll}
                className={`${btn} bg-background text-foreground`}
              >
                Download all
              </button>
            </div>
          </div>

          {visibleSaved.length === 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              No favorites yet — tap ☆ on a set to favorite it.
            </p>
          )}

          <ul className="mt-3 space-y-3">
            {pagedSaved.map((s) => (
              <li
                key={s.id}
                className="animate-fade-in rounded-xl border border-border bg-background p-3 transition-colors duration-200 hover:border-brand/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-medium text-foreground">
                    {s.label}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(s.savedAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-1 break-words text-xs text-muted-foreground">
                  {s.words.join(" ")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(s.id)}
                    aria-pressed={!!s.favorite}
                    aria-label={
                      s.favorite
                        ? `Remove ${s.label} from favorites`
                        : `Add ${s.label} to favorites`
                    }
                    className={`${btn} ${
                      s.favorite
                        ? "border-brand bg-brand text-brand-foreground hover:bg-brand"
                        : "text-muted-foreground"
                    }`}
                  >
                    {s.favorite ? "★ Favorited" : "☆ Favorite"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoad(s.words)}
                    aria-label={`Load ${s.label}`}
                    className={`${btn} text-foreground`}
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard.writeText(s.words.join(" "))}
                    aria-label={`Copy ${s.label}`}
                    className={`${btn} text-foreground`}
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(s.id)}
                    aria-label={`Delete ${s.label}`}
                    className={`${btn} text-destructive hover:bg-destructive/10`}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {totalSavedPages > 1 && (
            <nav
              aria-label="Saved sets pagination"
              className="mt-4 flex items-center justify-between gap-2"
            >
              <button
                type="button"
                onClick={() => onPageChange(Math.max(1, savedPage - 1))}
                disabled={savedPage <= 1}
                className={`${btn} bg-background text-foreground`}
              >
                Previous
              </button>
              <span aria-live="polite" className="text-xs tabular-nums text-muted-foreground">
                Page {savedPage} of {totalSavedPages}
              </span>
              <button
                type="button"
                onClick={() => onPageChange(Math.min(totalSavedPages, savedPage + 1))}
                disabled={savedPage >= totalSavedPages}
                className={`${btn} bg-background text-foreground`}
              >
                Next
              </button>
            </nav>
          )}
        </div>
      )}
    </>
  );
}

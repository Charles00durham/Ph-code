import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { reportError, toMessage } from "@/lib/errors";
import { ErrorScreen } from "@/components/common/ErrorScreen";
import { MessageBanner } from "@/components/common/MessageBanner";
import { ActionButton } from "@/components/common/ActionButton";
import { InlineActionForm } from "@/components/common/InlineActionForm";
import { PickerHeader } from "@/components/picker/PickerHeader";
import { WordGrid } from "@/components/picker/WordGrid";
import { SavedSetsPanel } from "@/components/picker/SavedSetsPanel";
import { useAppSettings } from "@/hooks/useAppSettings";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { useStatusMessage } from "@/hooks/useStatusMessage";
import { usePhraseGenerator } from "@/hooks/usePhraseGenerator";
import { useSavedSets } from "@/hooks/useSavedSets";
import { useSignOut } from "@/hooks/useSignOut";

function PickerError({ error, reset }: { error: unknown; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    reportError("picker.route", error);
  }, [error]);
  return (
    <ErrorScreen
      title="The picker didn't load"
      message={toMessage(error)}
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    />
  );
}

export const Route = createFileRoute("/_authenticated/picker")({
  head: () => ({
    meta: [
      { title: "Word Picker — Badbot" },
      {
        name: "description",
        content: "Generate and validate random 12-word BIP39 phrases.",
      },
      { property: "og:title", content: "Word Picker — Badbot" },
      {
        property: "og:description",
        content: "Generate and validate random 12-word BIP39 phrases.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Picker,
  errorComponent: PickerError,
});

function Picker() {
  const navigate = useNavigate();
  const signOut = useSignOut();
  const status = useStatusMessage();
  const { settings, settingsRef, loaded } = useAppSettings();
  const { canRead: canReachAdmin, isAdminRole } = useAdminAccess();

  const [label, setLabel] = useState("");
  const [bulkCount, setBulkCount] = useState("10");
  useEffect(() => {
    if (loaded) setBulkCount(String(settings.defaultBulkCount));
  }, [loaded, settings.defaultBulkCount]);

  const shouldAutoCopy = useCallback(() => settingsRef.current.autoCopyOnGenerate, [settingsRef]);

  const generator = usePhraseGenerator({
    status,
    shouldAutoCopy,
    enabled: loaded,
    initialWordCount: settings.defaultWordCount,
  });

  const sets = useSavedSets({
    status,
    perPage: settings.savedPerPage,
    favoritesFirst: settings.favoritesFirst,
    confirmDelete: settings.confirmDelete,
  });

  const saveLabel =
    sets.feedback === "saved" ? "Saved" : sets.feedback === "duplicate" ? "Already saved" : "Save words";

  return (
    <div className="min-h-dvh bg-background bg-[radial-gradient(60rem_40rem_at_50%_-10rem,var(--color-surface),transparent)] px-4 py-10 sm:px-6 sm:py-16">
      <main className="mx-auto w-full max-w-2xl">
        <h1 className="sr-only">Badbot Word Picker</h1>

        <PickerHeader
          showAdmin={canReachAdmin}
          onAdmin={() => navigate({ to: "/admin" })}
          onSignOut={() => void signOut()}
        />

        <MessageBanner error={status.error} notice={status.notice} onDismiss={status.clear} />

        <section
          aria-labelledby="generated-heading"
          className="mt-3 rounded-3xl border border-border bg-card p-4 shadow-soft sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="generated-heading" className="text-sm font-medium text-card-foreground">
              Generated words
            </h2>
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs tabular-nums text-muted-foreground">
              {generator.words.length}/{generator.wordCount}
            </span>
          </div>

          <WordGrid
            words={generator.words}
            wordCount={generator.wordCount}
            gen={generator.gen}
            onWordCountChange={generator.setWordCount}
          />

          <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <ActionButton
              onClick={() => void generator.roll()}
              disabled={generator.generating}
              aria-busy={generator.generating}
            >
              {generator.generating ? "Generating…" : "Generate new"}
            </ActionButton>
            <ActionButton variant="secondary" onClick={() => void generator.copy()}>
              {generator.copied ? "Copied" : "Copy"}
            </ActionButton>
          </div>

          <p aria-live="polite" className="sr-only">
            {generator.copied ? "Phrase copied to clipboard." : ""}
            {sets.feedback === "saved" ? "Set saved." : ""}
            {sets.feedback === "duplicate" ? "This set is already saved." : ""}
          </p>

          <InlineActionForm
            inputId="set-label"
            label="Name this set"
            placeholder="Name this set (optional)"
            maxLength={40}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            actionLabel={saveLabel}
            onAction={() => {
              if (sets.save(generator.words, label)) setLabel("");
            }}
          />

          {isAdminRole && (
            <InlineActionForm
              inputId="bulk-count"
              label="How many sets to generate"
              type="number"
              min={1}
              max={1000}
              placeholder="How many sets"
              value={bulkCount}
              onChange={(e) => setBulkCount(e.target.value)}
              actionVariant="secondary"
              actionDisabled={generator.bulkProgress !== null}
              actionBusy={generator.bulkProgress !== null}
              actionLabel={
                generator.bulkProgress !== null
                  ? `Generating ${generator.bulkProgress}…`
                  : "Bulk generate & download"
              }
              onAction={() => void generator.bulkDownload(bulkCount)}
            />
          )}

          <SavedSetsPanel
            saved={sets.saved}
            visibleSaved={sets.visibleSaved}
            pagedSaved={sets.pagedSaved}
            favoriteCount={sets.favoriteCount}
            onlyFavorites={sets.onlyFavorites}
            showSaved={sets.showSaved}
            savedPage={sets.page}
            totalSavedPages={sets.totalPages}
            onToggleShow={sets.toggleShow}
            onToggleOnlyFavorites={sets.toggleOnlyFavorites}
            onDownloadAll={sets.downloadAll}
            onToggleFavorite={sets.toggleFavorite}
            onLoad={generator.loadWords}
            onDelete={sets.remove}
            onPageChange={sets.setPage}
          />
        </section>
      </main>
    </div>
  );
}

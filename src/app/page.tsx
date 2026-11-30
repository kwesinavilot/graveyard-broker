export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-4xl font-semibold">Graveyard Broker</h1>
        <p className="text-bone-muted">
          Paste a public GitHub repo. Get a verdict (revive, sell or archive),
          the fixes that block a sale, and a listing draft.
        </p>
      </header>

      {/* Placeholder: the scan form (FR-01) is not wired up yet. */}
      <form className="flex flex-col gap-3 sm:flex-row" aria-label="Scan a repo">
        <label htmlFor="repo-url" className="sr-only">
          Repo URL
        </label>
        <input
          id="repo-url"
          name="url"
          type="url"
          placeholder="https://github.com/owner/repo"
          className="flex-1 rounded-md border border-bone-muted/40 bg-slate-raised px-4 py-3 font-mono text-sm placeholder:text-bone-muted"
          disabled
        />
        <button
          type="submit"
          className="rounded-md bg-amber px-5 py-3 font-medium text-slate disabled:opacity-60"
          disabled
        >
          Scan
        </button>
      </form>
    </main>
  );
}

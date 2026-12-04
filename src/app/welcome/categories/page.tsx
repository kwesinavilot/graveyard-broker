import type { Metadata } from "next";
import Link from "next/link";
import { FormSkeleton, Reveal } from "@/components/skeleton";
import { SubmitButton } from "@/components/submit-button";
import { requireUser } from "@/lib/auth/session";
import { getOnboarding } from "@/lib/onboarding";
import { safeNext } from "@/lib/safe-next";
import { chooseCategoriesAction } from "../actions";
import { CategoryPicker } from "./category-picker";

export const metadata: Metadata = { title: "Your projects · Graveyard Broker", robots: { index: false } };

export default function CategoriesPage({ searchParams }: PageProps<"/welcome/categories">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-16">
      <Reveal label="Loading" fallback={<FormSkeleton fields={5} />}>
        <Step searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Step({ searchParams }: Pick<PageProps<"/welcome/categories">, "searchParams">) {
  const user = await requireUser("/welcome");
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const ob = await getOnboarding(user.id);
  const seller = ob?.intent !== "buy";
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Link href={`/welcome?next=${encodeURIComponent(next)}`} className="text-sm text-bone-muted hover:text-amber">
          ← Step 1 of 2
        </Link>
        <h1 className="font-display text-3xl font-semibold">
          {seller ? "Which kinds of projects will you sell?" : "What kinds of projects are you looking for?"}
        </h1>
        <p className="text-bone-muted">
          {seller
            ? "Pick any that apply. The scanner also suggests a category for each listing, which you can change."
            : "Pick any that apply. We'll start your marketplace view there, and you can save searches for alerts later."}
        </p>
      </header>
      <form action={chooseCategoriesAction.bind(null, next)} className="flex flex-col gap-6">
        <CategoryPicker initial={ob?.interests ?? []} />
        <div className="flex items-center gap-4">
          <SubmitButton pendingLabel="Saving…" className="rounded-md bg-amber px-6 py-3 font-medium text-slate">
            {seller ? "Continue to scan a repo" : "Continue to the marketplace"}
          </SubmitButton>
          <Link href={next} className="text-sm text-bone-muted underline hover:text-amber">
            Skip
          </Link>
        </div>
      </form>
    </div>
  );
}

import { Flame, Scale, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FormSkeleton, Reveal } from "@/components/skeleton";
import { SubmitButton } from "@/components/submit-button";
import { requireUser } from "@/lib/auth/session";
import { getOnboarding } from "@/lib/onboarding";
import { safeNext } from "@/lib/safe-next";
import { AgreementChecks } from "@/components/agreement-checks";
import { chooseIntentAction } from "./actions";

export const metadata: Metadata = { title: "Welcome · Graveyard Broker", robots: { index: false } };

const OPTIONS = [
  { id: "sell", Icon: Flame, title: "Sell a project", body: "Scan an old repo, see what blocks a sale, and publish a listing." },
  { id: "buy", Icon: Search, title: "Buy a project", body: "Browse projects with honest condition reports and make offers." },
  { id: "both", Icon: Scale, title: "Both", body: "List your own projects and browse others." },
] as const;

export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <Reveal label="Loading" fallback={<FormSkeleton fields={3} />}>
        <Step searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Step({ searchParams }: Pick<PageProps<"/welcome">, "searchParams">) {
  const user = await requireUser("/welcome");
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const current = (await getOnboarding(user.id))?.intent ?? null;
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-bone-muted">Step 1 of 2</p>
        <h1 className="font-display text-4xl font-semibold">Welcome, {user.name.split(" ")[0]}.</h1>
        <p className="text-lg text-bone-muted">What do you want to do on Graveyard Broker?</p>
      </header>
      {sp.error === "choose" && (
        <p role="alert" className="text-sm text-amber">
          Choose one option to continue.
        </p>
      )}
      {sp.error === "terms" && (
        <p role="alert" className="text-sm text-amber">
          Accept the Terms of Use to continue.
        </p>
      )}
      <form action={chooseIntentAction.bind(null, next)} className="flex flex-col gap-6">
        <fieldset className="grid gap-4 sm:grid-cols-3">
          <legend className="sr-only">What do you want to do?</legend>
          {OPTIONS.map((o) => (
            <label
              key={o.id}
              className="lift flex cursor-pointer flex-col gap-2 rounded-lg border border-bone-muted/25 bg-slate-raised p-5 has-[:checked]:border-amber has-[:checked]:bg-amber/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber"
            >
              <input type="radio" name="intent" value={o.id} defaultChecked={current === o.id} required className="sr-only" />
              <o.Icon aria-hidden="true" className="h-6 w-6 text-amber" strokeWidth={1.75} />
              <span className="font-display text-lg font-semibold">{o.title}</span>
              <span className="text-sm text-bone-muted">{o.body}</span>
            </label>
          ))}
        </fieldset>
        <AgreementChecks userId={user.id} ids={["terms-of-use"]} />
        <p className="-mt-3 text-xs text-bone-muted">
          See also the{" "}
          <Link href="/legal/privacy-policy" className="underline">
            Privacy Policy
          </Link>
          .
        </p>
        <div className="flex items-center gap-4">
          <SubmitButton pendingLabel="Saving…" className="rounded-md bg-amber px-6 py-3 font-medium text-slate">
            Continue
          </SubmitButton>
          <Link href={next} className="text-sm text-bone-muted underline hover:text-amber">
            Skip for now
          </Link>
        </div>
      </form>
    </div>
  );
}

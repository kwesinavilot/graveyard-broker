"use server";

import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { creditEvents, users } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";

// FR-15 test-mode checkout. No payment provider is called and no card data is
// stored. It is enabled only when CHECKOUT_MODE=test, so a production deploy
// can't hand out free scans by accident.

const PRICE_PER_SCAN = 10;
const qtySchema = z.coerce.number().int().min(1).max(10);
const TEST_CARD = "4242424242424242";

export async function testCheckoutAction(form: FormData): Promise<void> {
  const user = await requireUser("/credits");
  if (process.env.CHECKOUT_MODE !== "test") redirect("/credits?notice=checkout-disabled");
  const qty = qtySchema.safeParse(form.get("quantity"));
  const card = String(form.get("card") ?? "").replace(/\s+/g, "");
  if (!qty.success) redirect("/credits?notice=bad-quantity");
  if (card !== TEST_CARD) redirect("/credits?notice=bad-card");

  await db.transaction(async (tx) => {
    await tx.update(users).set({ credits: sql`${users.credits} + ${qty.data}` }).where(eq(users.id, user.id));
    await tx.insert(creditEvents).values({
      userId: user.id,
      delta: qty.data,
      reason: `test_checkout:${qty.data}x$${PRICE_PER_SCAN}`,
    });
  });
  redirect(`/credits?notice=bought-${qty.data}`);
}

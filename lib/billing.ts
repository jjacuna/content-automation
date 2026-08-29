import Stripe from "stripe";
import { plans } from "@/lib/plans";
import { productSlug } from "@/lib/product";
import type { PlanId } from "@/lib/types";

export type CheckoutResult =
  | { status: "ready"; url: string }
  | { status: "configuration_required"; message: string; missing: string[] };

export function planFromStripePriceId(priceId: string | null | undefined): PlanId | null {
  if (!priceId) return null;
  return ((Object.keys(plans) as PlanId[]).find((planId) => process.env[plans[planId].env] === priceId) || null);
}

export async function createCheckoutSession(planId: PlanId, email: string | undefined, workspaceId: string): Promise<CheckoutResult> {
  const plan = plans[planId];
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const priceId = process.env[plan.env];
  const missing = [!secretKey ? "STRIPE_SECRET_KEY" : "", !priceId ? plan.env : ""].filter(Boolean);

  if (!secretKey || !priceId) {
    return {
      status: "configuration_required",
      message: `Stripe Checkout for ${plan.name} is ready to activate after the missing environment variables are set.`,
      missing
    };
  }

  const stripe = new Stripe(secretKey);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    client_reference_id: workspaceId,
    customer_email: email,
    line_items: [
      {
        price: priceId,
        quantity: 1
      }
    ],
    success_url: `${appUrl}/dashboard?checkout=success&plan=${planId}`,
    cancel_url: `${appUrl}/revenue?checkout=cancelled&plan=${planId}`,
    metadata: {
      workspaceId,
      plan: planId,
      product: productSlug
    },
    subscription_data: {
      metadata: {
        workspaceId,
        plan: planId,
        product: productSlug
      }
    }
  });

  if (!session.url) {
    throw new Error("Stripe did not return a Checkout URL.");
  }

  return {
    status: "ready",
    url: session.url
  };
}

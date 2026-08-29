import Stripe from "stripe";
import { NextResponse } from "next/server";
import { planFromStripePriceId } from "@/lib/billing";
import { hasProcessedStripeEvent, markStripeEventProcessed, recordUsage, saveSubscription } from "@/lib/data";
import { plans } from "@/lib/plans";
import type { PlanId, SubscriptionRecord } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 10;

function isPlanId(value: string | undefined): value is PlanId {
  return Boolean(value && value in plans);
}

function timestampToIso(value: number | null | undefined): string | undefined {
  return value ? new Date(value * 1000).toISOString() : undefined;
}

function subscriptionStatus(status: Stripe.Subscription.Status): SubscriptionRecord["status"] {
  if (
    status === "active" ||
    status === "trialing" ||
    status === "past_due" ||
    status === "canceled" ||
    status === "incomplete" ||
    status === "incomplete_expired" ||
    status === "unpaid" ||
    status === "paused"
  ) {
    return status;
  }
  return "inactive";
}

async function saveStripeSubscription(subscription: Stripe.Subscription, fallbackWorkspaceId?: string, fallbackPlan?: PlanId): Promise<string | null> {
  const period = subscription as Stripe.Subscription & { current_period_end?: number | null };
  const workspaceId = subscription.metadata.workspaceId || fallbackWorkspaceId;
  const priceId = subscription.items.data[0]?.price.id;
  const plan = (isPlanId(subscription.metadata.plan) ? subscription.metadata.plan : null) || planFromStripePriceId(priceId) || fallbackPlan;

  if (!workspaceId || !plan) {
    return null;
  }

  await saveSubscription(workspaceId, {
    plan,
    status: subscriptionStatus(subscription.status),
    stripeCustomerId: typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
    stripeSubscriptionId: subscription.id,
    stripePriceId: priceId,
    currentPeriodEnd: timestampToIso(period.current_period_end),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    updatedAt: new Date().toISOString()
  });

  return workspaceId;
}

export async function POST(request: Request) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const payload = await request.text();

  if (!secretKey || !webhookSecret) {
    return NextResponse.json({
      received: false,
      status: "configuration_required",
      missing: [!secretKey ? "STRIPE_SECRET_KEY" : "", !webhookSecret ? "STRIPE_WEBHOOK_SECRET" : ""].filter(Boolean)
    });
  }

  const stripe = new Stripe(secretKey);
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ received: false, error: "Missing Stripe signature" }, { status: 400 });
  }

  try {
    const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    if (await hasProcessedStripeEvent(event.id)) {
      return NextResponse.json({ received: true, duplicate: true });
    }
    const object = event.data.object as { metadata?: Record<string, string>; client_reference_id?: string };
    const workspaceId = object.metadata?.workspaceId || object.metadata?.workspace_id || object.client_reference_id;
    const plan = isPlanId(object.metadata?.plan) ? object.metadata.plan : undefined;

    if (!workspaceId) {
      return NextResponse.json({ received: false, error: "Missing workspace metadata" }, { status: 400 });
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (typeof session.subscription === "string") {
        const subscription = await stripe.subscriptions.retrieve(session.subscription);
        await saveStripeSubscription(subscription, workspaceId, plan);
      } else if (plan) {
        await saveSubscription(workspaceId, {
          plan,
          status: "active",
          stripeCustomerId: typeof session.customer === "string" ? session.customer : session.customer?.id,
          updatedAt: new Date().toISOString()
        });
      }
    }

    if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      await saveStripeSubscription(event.data.object as Stripe.Subscription, workspaceId, plan);
    }

    await recordUsage(workspaceId, `stripe.${event.type}`, {
      eventId: event.id,
      livemode: event.livemode
    });
    await markStripeEventProcessed(event.id, event.type, event.livemode);

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error(JSON.stringify({ level: "error", event: "stripe.webhook.rejected", message: error instanceof Error ? error.message : "Invalid webhook" }));
    return NextResponse.json({ received: false, error: "Invalid webhook" }, { status: 400 });
  }
}

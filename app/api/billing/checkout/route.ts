import { NextResponse } from "next/server";
import { createCheckoutSession } from "@/lib/billing";
import { isResponse, resolveRequestContext } from "@/lib/http";
import { ownerRoles } from "@/lib/security";
import { plans } from "@/lib/plans";
import type { PlanId } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 10;

export async function POST(request: Request) {
  const json = (await request.json().catch(() => ({}))) as { plan?: PlanId; email?: string; workspaceId?: string };
  const plan = json.plan;

  if (!plan || !(plan in plans)) {
    return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
  }

  const context = await resolveRequestContext(json.workspaceId, ownerRoles);
  if (isResponse(context)) return context;

  const result = await createCheckoutSession(plan, context.user?.email || json.email, context.workspaceId);

  return NextResponse.json(result);
}

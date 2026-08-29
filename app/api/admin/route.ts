import { NextResponse } from "next/server";
import { getDataPersistenceMode, getEffectivePlan, getWorkspaceState } from "@/lib/data";
import { isResponse, resolveRequestContext } from "@/lib/http";
import { isOpenAIEnabled } from "@/lib/openai";
import { plans } from "@/lib/plans";
import { isSupabaseConfigured } from "@/lib/supabase";
import { isAuthRequired, ownerRoles } from "@/lib/security";

export async function GET(request: Request) {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId") || undefined;
  const context = await resolveRequestContext(workspaceId, ownerRoles);
  if (isResponse(context)) return context;

  const state = await getWorkspaceState(context.workspaceId);
  const latestCampaign = state.campaigns[0];

  return NextResponse.json({
    success: true,
    admin: {
      workspaceId: state.workspaceId,
      workspaceName: state.workspaceName,
      plan: getEffectivePlan(state),
      subscription: state.subscription,
      authRequired: isAuthRequired(),
      persistence: getDataPersistenceMode(),
      supabase: isSupabaseConfigured() ? "configured" : "local",
      openai: isOpenAIEnabled() ? "configured" : "local",
      stripe: process.env.STRIPE_SECRET_KEY ? "configured" : "configuration_required",
      resend: process.env.RESEND_API_KEY ? "configured" : "local_outbox",
      campaigns: state.campaigns.length,
      assets: latestCampaign?.assets.length || 0,
      approvals: latestCampaign?.approvals.length || 0,
      apiKeys: state.apiKeys.length,
      usageEvents: state.usageEvents.length,
      outboxMessages: state.outbox.length,
      plans: Object.values(plans)
    }
  });
}

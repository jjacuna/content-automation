import { NextResponse } from "next/server";
import { getWorkspaceState, saveCampaign } from "@/lib/data";
import { isResponse, jsonError, resolveRequestContext } from "@/lib/http";
import { isGenerationSection, regenerateCampaignSection } from "@/lib/section-generation";
import type { Campaign } from "@/lib/types";
import { contentWriteRoles } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 10;

export async function POST(request: Request, context: { params: Promise<{ section: string }> }) {
  const { section } = await context.params;
  if (!isGenerationSection(section)) {
    return jsonError("Unknown generation section", 404);
  }

  const body = (await request.json().catch(() => ({}))) as { workspaceId?: string; campaignId?: string; campaign?: Campaign };
  const requestContext = await resolveRequestContext(body.workspaceId, contentWriteRoles);
  if (isResponse(requestContext)) return requestContext;

  const state = await getWorkspaceState(requestContext.workspaceId);
  const suppliedCampaign = body.campaign?.workspaceId === requestContext.workspaceId ? body.campaign : undefined;
  const campaign = (body.campaignId ? state.campaigns.find((item) => item.id === body.campaignId) : state.campaigns[0]) || suppliedCampaign;
  if (!campaign) {
    return jsonError("Generate a campaign before regenerating a section.", 404);
  }

  const nextCampaign = regenerateCampaignSection(campaign, section, state.brandDNA);
  const nextState = await saveCampaign(nextCampaign, `section.${section}.generated`, {
    campaignId: campaign.id,
    section
  });

  return NextResponse.json({ campaign: nextCampaign, state: nextState, section });
}

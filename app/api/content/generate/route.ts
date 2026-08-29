import { NextResponse } from "next/server";
import { generateCampaign } from "@/lib/content-engine";
import { assertCampaignLimit, getWorkspaceState, saveCampaign } from "@/lib/data";
import { isResponse, resolveRequestContext } from "@/lib/http";
import { contentWriteRoles } from "@/lib/security";
import { generateOpenAICampaign } from "@/lib/openai";
import { generateInputSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 10;

export async function POST(request: Request) {
  const json = await request.json();
  const parsed = generateInputSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const context = await resolveRequestContext(parsed.data.workspaceId, contentWriteRoles);
  if (isResponse(context)) return context;

  const input = { ...parsed.data, workspaceId: context.workspaceId };
  const limit = await assertCampaignLimit(context.workspaceId);
  if (!limit.allowed) {
    return NextResponse.json({ error: limit.message, limit }, { status: 402 });
  }

  const state = await getWorkspaceState(context.workspaceId);
  const aiCampaign = await generateOpenAICampaign(input, state.brandDNA).catch(() => null);
  const campaign = aiCampaign || generateCampaign(input, state.brandDNA);
  const nextState = await saveCampaign(campaign);

  return NextResponse.json({
    campaign,
    state: nextState,
    generatedBy: aiCampaign ? "openai" : "local-engine"
  });
}

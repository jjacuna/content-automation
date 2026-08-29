import { NextResponse } from "next/server";
import { generateCampaign } from "@/lib/content-engine";
import { assertCampaignLimit, getWorkspaceState, saveCampaign } from "@/lib/data";
import { isResponse, jsonError, resolveRequestContext } from "@/lib/http";
import { generateOpenAICampaign } from "@/lib/openai";
import { generateInputSchema } from "@/lib/validation";
import { contentWriteRoles } from "@/lib/security";

export async function POST(request: Request) {
  const parsed = generateInputSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return jsonError("Invalid generation input", 422, parsed.error.flatten());
  }

  const context = await resolveRequestContext(parsed.data.workspaceId, contentWriteRoles);
  if (isResponse(context)) return context;

  const limit = await assertCampaignLimit(context.workspaceId);
  if (!limit.allowed) {
    return NextResponse.json({ error: limit.message, limit }, { status: 402 });
  }

  const state = await getWorkspaceState(context.workspaceId);
  const input = { ...parsed.data, workspaceId: context.workspaceId };
  const aiCampaign = await generateOpenAICampaign(input, state.brandDNA).catch(() => null);
  const campaign = aiCampaign || generateCampaign(input, state.brandDNA);
  const nextState = await saveCampaign(campaign);

  return NextResponse.json({
    success: true,
    mode: aiCampaign ? "openai" : "local",
    campaign,
    state: nextState
  });
}

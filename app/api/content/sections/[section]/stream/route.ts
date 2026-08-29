import { getWorkspaceState, saveCampaign } from "@/lib/data";
import { isResponse, jsonError, resolveRequestContext } from "@/lib/http";
import { isGenerationSection, regenerateCampaignSection, sectionProgressSteps } from "@/lib/section-generation";
import type { Campaign } from "@/lib/types";
import { contentWriteRoles } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 10;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: Request, context: { params: Promise<{ section: string }> }) {
  const { section } = await context.params;
  if (!isGenerationSection(section)) {
    return jsonError("Unknown generation section", 404);
  }

  const body = (await request.json().catch(() => ({}))) as { workspaceId?: string; campaignId?: string; campaign?: Campaign };
  const requestContext = await resolveRequestContext(body.workspaceId, contentWriteRoles);
  if (isResponse(requestContext)) return requestContext;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => controller.enqueue(encoder.encode(sse(event, data)));

      try {
        send("progress", { section, message: "Opening workspace state" });
        const state = await getWorkspaceState(requestContext.workspaceId);
        const suppliedCampaign = body.campaign?.workspaceId === requestContext.workspaceId ? body.campaign : undefined;
        const campaign = (body.campaignId ? state.campaigns.find((item) => item.id === body.campaignId) : state.campaigns[0]) || suppliedCampaign;
        if (!campaign) {
          send("error", { message: "Generate a campaign before regenerating a section." });
          controller.close();
          return;
        }

        for (const message of sectionProgressSteps(section)) {
          send("progress", { section, message });
          await sleep(80);
        }

        const nextCampaign = regenerateCampaignSection(campaign, section, state.brandDNA);
        const nextState = await saveCampaign(nextCampaign, `section.${section}.generated`, {
          campaignId: campaign.id,
          section
        });

        send("complete", { section, campaign: nextCampaign, state: nextState });
        controller.close();
      } catch (error) {
        send("error", { message: error instanceof Error ? error.message : "Section generation failed." });
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    }
  });
}

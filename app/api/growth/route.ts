import { NextResponse } from "next/server";
import { generateGrowthRecommendations } from "@/lib/content-engine";
import { getWorkspaceState, recordUsage } from "@/lib/data";
import { isResponse, resolveRequestContext } from "@/lib/http";
import { generateInputSchema } from "@/lib/validation";
import { contentWriteRoles } from "@/lib/security";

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
  const state = await getWorkspaceState(context.workspaceId);
  const growth = generateGrowthRecommendations(input, state.brandDNA);
  await recordUsage(input.workspaceId, "growth.generated", { recommendations: growth.length });

  return NextResponse.json({ growth });
}

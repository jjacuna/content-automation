import { NextResponse } from "next/server";
import { getWorkspaceState } from "@/lib/data";
import { isResponse, resolveRequestContext } from "@/lib/http";
import { readRoles } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const context = await resolveRequestContext(url.searchParams.get("workspaceId") || undefined, readRoles);
  if (isResponse(context)) return context;

  const state = await getWorkspaceState(context.workspaceId);
  const latest = state.campaigns[0];

  return NextResponse.json({
    analytics: latest?.analytics || {
      assetsGenerated: 0,
      calendarDays: 0,
      repurposeRatio: "1:0",
      estimatedHoursSaved: 0,
      revenueIdeas: 0,
      approvalVelocity: "No campaign generated yet"
    },
    usageEvents: state.usageEvents.slice(0, 20),
    outbox: state.outbox.slice(0, 20)
  });
}

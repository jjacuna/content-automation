import { NextResponse } from "next/server";
import { generateAutopilotBrief } from "@/lib/autopilot";
import { getDataPersistenceMode, getWorkspaceState } from "@/lib/data";
import { isResponse, resolveRequestContext } from "@/lib/http";
import { readRoles } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId") || undefined;
  const context = await resolveRequestContext(workspaceId, readRoles);
  if (isResponse(context)) return context;

  const state = await getWorkspaceState(context.workspaceId);
  const brief = generateAutopilotBrief(state, getDataPersistenceMode());

  return NextResponse.json({
    success: true,
    brief
  });
}

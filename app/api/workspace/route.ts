import { NextResponse } from "next/server";
import { getWorkspaceState } from "@/lib/data";
import { isResponse, resolveRequestContext } from "@/lib/http";

export async function GET(request: Request) {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId") || undefined;
  const context = await resolveRequestContext(workspaceId);
  if (isResponse(context)) return context;

  const state = await getWorkspaceState(context.workspaceId);
  return NextResponse.json({ success: true, state });
}

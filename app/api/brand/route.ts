import { NextResponse } from "next/server";
import { normalizeBrandDNA } from "@/lib/content-engine";
import { getWorkspaceState, saveBrandDNA } from "@/lib/data";
import { isResponse, jsonError, resolveRequestContext } from "@/lib/http";
import { brandDNASchema } from "@/lib/validation";
import { contentWriteRoles, readRoles } from "@/lib/security";

export async function GET(request: Request) {
  const workspaceId = new URL(request.url).searchParams.get("workspaceId") || undefined;
  const context = await resolveRequestContext(workspaceId, readRoles);
  if (isResponse(context)) return context;

  const state = await getWorkspaceState(context.workspaceId);
  return NextResponse.json({ success: true, brandDNA: state.brandDNA });
}

export async function POST(request: Request) {
  const parsed = brandDNASchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return jsonError("Invalid Brand DNA", 422, parsed.error.flatten());
  }

  const context = await resolveRequestContext(parsed.data.workspaceId, contentWriteRoles);
  if (isResponse(context)) return context;

  const brandDNA = normalizeBrandDNA(parsed.data);
  const state = await saveBrandDNA(context.workspaceId, brandDNA);
  return NextResponse.json({ success: true, brandDNA, state });
}

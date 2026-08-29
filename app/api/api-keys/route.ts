import { NextResponse } from "next/server";
import { createApiKey } from "@/lib/data";
import { isResponse, jsonError, resolveRequestContext } from "@/lib/http";
import { ownerRoles } from "@/lib/security";
import { auditSecurityEvent } from "@/lib/audit";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { workspaceId?: string; name?: string };
  const context = await resolveRequestContext(body.workspaceId, ownerRoles);
  if (isResponse(context)) return context;

  const name = (body.name || "Production API key").trim();
  if (name.length < 3) {
    return jsonError("API key name is too short", 422);
  }

  const result = await createApiKey(context.workspaceId, name);
  await auditSecurityEvent({
    event: "api_key.created",
    outcome: "success",
    request,
    workspaceId: context.workspaceId,
    actorUserId: context.user?.id,
    actorEmail: context.user?.email,
    metadata: { keyId: result.record.id }
  });
  return NextResponse.json({ success: true, ...result });
}

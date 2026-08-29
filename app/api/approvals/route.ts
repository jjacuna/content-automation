import { NextResponse } from "next/server";
import { updateApproval } from "@/lib/data";
import { isResponse, jsonError, resolveRequestContext } from "@/lib/http";
import { approvalSchema } from "@/lib/validation";
import { approvalWriteRoles } from "@/lib/security";

async function handleApprovalUpdate(request: Request) {
  const parsed = approvalSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return jsonError("Invalid approval update", 422, parsed.error.flatten());
  }

  const context = await resolveRequestContext(parsed.data.workspaceId, approvalWriteRoles);
  if (isResponse(context)) return context;

  const state = await updateApproval(context.workspaceId, parsed.data.approvalId, parsed.data.status, parsed.data.note);
  return NextResponse.json({ success: true, state });
}

export async function POST(request: Request) {
  return handleApprovalUpdate(request);
}

export async function PATCH(request: Request) {
  return handleApprovalUpdate(request);
}

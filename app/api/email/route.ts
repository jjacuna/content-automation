import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";
import { isResponse, jsonError, resolveRequestContext } from "@/lib/http";
import { emailSchema } from "@/lib/validation";
import { approvalWriteRoles } from "@/lib/security";

export async function POST(request: Request) {
  const parsed = emailSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return jsonError("Invalid email request", 422, parsed.error.flatten());
  }

  const context = await resolveRequestContext(parsed.data.workspaceId, approvalWriteRoles);
  if (isResponse(context)) return context;

  const message = await sendEmail(context.workspaceId, parsed.data.to, parsed.data.subject, parsed.data.body);
  return NextResponse.json({ success: true, message });
}

import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";
import { isResponse, resolveRequestContext } from "@/lib/http";
import { emailSchema } from "@/lib/validation";
import { approvalWriteRoles } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 10;

export async function POST(request: Request) {
  const json = await request.json();
  const parsed = emailSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const context = await resolveRequestContext(parsed.data.workspaceId, approvalWriteRoles);
  if (isResponse(context)) return context;

  const { to, subject, body } = parsed.data;
  const message = await sendEmail(context.workspaceId, to, subject, body);
  return NextResponse.json({ message });
}

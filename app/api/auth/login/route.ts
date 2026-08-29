import { NextResponse } from "next/server";
import { authenticateUser, setSessionCookie } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { isSupabaseAuthConfigured } from "@/lib/supabase";
import { auditSecurityEvent } from "@/lib/audit";

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  const isForm = contentType.includes("form");
  const body = isForm
    ? Object.fromEntries((await request.formData()).entries())
    : ((await request.json().catch(() => ({}))) as { email?: string; password?: string });
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  const user = await authenticateUser(email, password);

  if (!user) {
    await auditSecurityEvent({ event: "auth.login", outcome: "failure", request, actorEmail: email.trim().toLowerCase() });
    if (isForm) {
      return NextResponse.redirect(new URL("/login?error=1", request.url), { status: 303 });
    }
    return jsonError("Invalid credentials", 401);
  }

  await auditSecurityEvent({
    event: "auth.login",
    outcome: "success",
    request,
    workspaceId: user.workspaceId,
    actorUserId: user.id,
    actorEmail: user.email
  });

  const response = isForm ? NextResponse.redirect(new URL("/dashboard", request.url), { status: 303 }) : NextResponse.json({ success: true, user });
  if (!isSupabaseAuthConfigured()) setSessionCookie(response, user);
  return response;
}

import { NextResponse } from "next/server";
import { authenticateUser, setSessionCookie } from "@/lib/auth";
import { jsonError } from "@/lib/http";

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
    if (isForm) {
      return NextResponse.redirect(new URL("/login?error=1", request.url), { status: 303 });
    }
    return jsonError("Invalid credentials", 401);
  }

  const response = isForm ? NextResponse.redirect(new URL("/dashboard", request.url), { status: 303 }) : NextResponse.json({ success: true, user });
  setSessionCookie(response, user);
  return response;
}

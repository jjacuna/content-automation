import { NextResponse } from "next/server";
import { clearSessionCookie, signOutCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  await signOutCurrentUser();
  const response = NextResponse.redirect(new URL("/login", request.url), { status: 303 });
  clearSessionCookie(response);
  return response;
}

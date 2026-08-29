import { NextResponse } from "next/server";
import { clearSessionCookie, signOutCurrentUser } from "@/lib/auth";

export async function POST() {
  await signOutCurrentUser();
  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  return response;
}

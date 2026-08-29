import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabaseWorkspaceMembershipForUser } from "@/lib/data";
import { defaultLocalAdminEmail } from "@/lib/product";
import { isPrivateBetaEmailAllowed, isProductionRuntime } from "@/lib/security";
import { getSupabaseServerClient, isSupabaseAuthConfigured } from "@/lib/supabase";
import type { WorkspaceRole } from "@/lib/types";

const cookieName = "ceos_session";

export interface SessionUser {
  id?: string;
  email: string;
  role: WorkspaceRole;
  workspaceId: string;
}

function secret(): string {
  return process.env.AUTH_SECRET || "content-engine-os-local-development-secret";
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

function encodeSession(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decodeSession(value: string | undefined): SessionUser | null {
  if (!value) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature || sign(payload) !== signature) return null;

  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionUser;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  if (isSupabaseAuthConfigured()) {
    const supabase = await getSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    if (data.user?.email && isPrivateBetaEmailAllowed(data.user.email)) {
      const membership = await getSupabaseWorkspaceMembershipForUser(data.user.id, data.user.email);
      return {
        id: data.user.id,
        email: data.user.email,
        role: membership.role,
        workspaceId: membership.workspaceId
      };
    }

    return null;
  }

  if (isProductionRuntime()) return null;

  const cookieStore = await cookies();
  return decodeSession(cookieStore.get(cookieName)?.value);
}

export function setSessionCookie(response: NextResponse, user: SessionUser): void {
  response.cookies.set(cookieName, encodeSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(cookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0
  });
}

export async function signOutCurrentUser(): Promise<void> {
  if (!isSupabaseAuthConfigured()) {
    return;
  }

  const supabase = await getSupabaseServerClient();
  await supabase.auth.signOut();
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export async function authenticateUser(email: string, password: string): Promise<SessionUser | null> {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSupabaseAuthConfigured()) {
    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password
    });

    if (error || !data.user?.email || !isPrivateBetaEmailAllowed(data.user.email)) {
      return null;
    }

    const membership = await getSupabaseWorkspaceMembershipForUser(data.user.id, data.user.email);
    return {
      id: data.user.id,
      email: data.user.email,
      role: membership.role,
      workspaceId: membership.workspaceId
    };
  }

  if (isProductionRuntime()) return null;

  const localEmail = (process.env.LOCAL_ADMIN_EMAIL || defaultLocalAdminEmail).trim().toLowerCase();
  const localPassword = process.env.LOCAL_ADMIN_PASSWORD || "change-me-before-deploy";

  if (normalizedEmail === localEmail && safeEqual(password, localPassword)) {
    return {
      email: normalizedEmail,
      role: "owner",
      workspaceId: "demo-workspace"
    };
  }

  return null;
}

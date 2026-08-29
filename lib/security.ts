import type { WorkspaceRole } from "@/lib/types";

export const readRoles: WorkspaceRole[] = ["owner", "strategist", "editor", "designer", "viewer"];
export const contentWriteRoles: WorkspaceRole[] = ["owner", "strategist", "editor", "designer"];
export const approvalWriteRoles: WorkspaceRole[] = ["owner", "strategist", "editor"];
export const ownerRoles: WorkspaceRole[] = ["owner"];

export function isProductionRuntime(): boolean {
  return process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production" && process.env.AUTH_REQUIRED === "true";
}

export function isAuthRequired(): boolean {
  return isProductionRuntime() || process.env.AUTH_REQUIRED === "true";
}

export function isPrivateBetaEmailAllowed(email: string): boolean {
  if (!isProductionRuntime()) return true;
  const allowlist = (process.env.PRIVATE_BETA_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.trim().toLowerCase());
}

export interface ProductionReadiness {
  ready: boolean;
  checks: {
    authRequired: boolean;
    supabaseUrl: boolean;
    supabasePublishableKey: boolean;
    supabaseServerKey: boolean;
    durablePersistence: boolean;
    appUrl: boolean;
    privateBetaAllowlist: boolean;
  };
}

export function getProductionReadiness(): ProductionReadiness {
  const supabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabasePublishableKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const supabaseServerKey = Boolean(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  const checks = {
    authRequired: isAuthRequired(),
    supabaseUrl,
    supabasePublishableKey,
    supabaseServerKey,
    durablePersistence: supabaseUrl && supabaseServerKey,
    appUrl: !isProductionRuntime() || appUrl.startsWith("https://"),
    privateBetaAllowlist: !isProductionRuntime() || (process.env.PRIVATE_BETA_EMAILS || "").split(",").some((value) => value.trim().includes("@"))
  };

  return {
    ready: Object.values(checks).every(Boolean),
    checks
  };
}

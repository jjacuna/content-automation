import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { selectWorkspaceId } from "@/lib/http";
import { getProductionReadiness, isAuthRequired, isPrivateBetaEmailAllowed } from "@/lib/security";
import { middleware } from "@/middleware";

const originalEnv = { ...process.env };

afterEach(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

describe("production security boundary", () => {
  it("always derives an authenticated workspace from the session", () => {
    const selected = selectWorkspaceId(
      { id: "user-1", email: "owner@example.com", role: "owner", workspaceId: "workspace-safe" },
      "workspace-attacker-controlled",
      "supabase"
    );
    expect(selected).toBe("workspace-safe");
  });

  it("requires authentication automatically on Vercel production", () => {
    process.env.VERCEL_ENV = "production";
    process.env.AUTH_REQUIRED = "false";
    expect(isAuthRequired()).toBe(true);
  });

  it("only allows invited private-beta accounts in production", () => {
    process.env.VERCEL_ENV = "production";
    process.env.PRIVATE_BETA_EMAILS = " Founder@Example.com, editor@example.com ";
    expect(isPrivateBetaEmailAllowed("founder@example.com")).toBe(true);
    expect(isPrivateBetaEmailAllowed("stranger@example.com")).toBe(false);
  });

  it("reports production unready until durable auth and storage are configured", () => {
    process.env.VERCEL_ENV = "production";
    process.env.NEXT_PUBLIC_APP_URL = "https://content.example.com";
    process.env.PRIVATE_BETA_EMAILS = "founder@example.com";
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.SUPABASE_SECRET_KEY;
    expect(getProductionReadiness().ready).toBe(false);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "publishable-key";
    process.env.SUPABASE_SECRET_KEY = "server-key";
    expect(getProductionReadiness().ready).toBe(true);
  });

  it("rejects cross-origin writes and oversized API requests", async () => {
    const crossOrigin = await middleware(
      new NextRequest("https://app.example.com/api/settings", {
        method: "PATCH",
        headers: { host: "app.example.com", origin: "https://evil.example.com" }
      })
    );
    expect(crossOrigin.status).toBe(403);

    const oversized = await middleware(
      new NextRequest("https://app.example.com/api/settings", {
        method: "PATCH",
        headers: { host: "app.example.com", "content-length": "1000001" }
      })
    );
    expect(oversized.status).toBe(413);

    const chunkedOversized = await middleware(
      new NextRequest("https://app.example.com/api/settings", {
        method: "PATCH",
        headers: { host: "app.example.com" },
        body: "x".repeat(1_000_001)
      })
    );
    expect(chunkedOversized.status).toBe(413);
  });

  it("adds browser security headers", async () => {
    const response = await middleware(new NextRequest("https://app.example.com/dashboard"));
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });
});

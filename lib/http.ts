import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { getDataPersistenceMode } from "@/lib/data";
import { emptyWorkspaceState } from "@/lib/defaults";

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      success: false,
      error: message,
      details
    },
    { status }
  );
}

export async function resolveRequestContext(workspaceId?: string): Promise<{ user: SessionUser | null; workspaceId: string } | NextResponse> {
  const user = await getCurrentUser();
  const authRequired = process.env.AUTH_REQUIRED === "true";

  if (authRequired && !user) {
    return jsonError("Authentication required", 401);
  }

  const mode = getDataPersistenceMode();
  const requestedWorkspaceId = mode === "demo-memory" && workspaceId === emptyWorkspaceState.workspaceId ? undefined : workspaceId;

  return {
    user,
    workspaceId: requestedWorkspaceId || user?.workspaceId || (mode === "demo-memory" ? `demo-session-${randomUUID()}` : emptyWorkspaceState.workspaceId)
  };
}

export function isResponse(value: unknown): value is NextResponse {
  return value instanceof NextResponse;
}

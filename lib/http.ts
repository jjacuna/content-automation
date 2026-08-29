import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { getDataPersistenceMode, type DataPersistenceMode } from "@/lib/data";
import { emptyWorkspaceState } from "@/lib/defaults";
import { getProductionReadiness, isAuthRequired, isProductionRuntime } from "@/lib/security";
import type { WorkspaceRole } from "@/lib/types";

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

export function selectWorkspaceId(user: SessionUser | null, requestedWorkspaceId: string | undefined, mode: DataPersistenceMode): string {
  if (user) return user.workspaceId;
  const requested = mode === "demo-memory" && requestedWorkspaceId === emptyWorkspaceState.workspaceId ? undefined : requestedWorkspaceId;
  return requested || (mode === "demo-memory" ? `demo-session-${randomUUID()}` : emptyWorkspaceState.workspaceId);
}

export async function resolveRequestContext(
  workspaceId?: string,
  allowedRoles?: WorkspaceRole[]
): Promise<{ user: SessionUser | null; workspaceId: string } | NextResponse> {
  if (isProductionRuntime() && !getProductionReadiness().ready) {
    return jsonError("Production configuration incomplete", 503);
  }

  const user = await getCurrentUser();
  const authRequired = isAuthRequired();

  if (authRequired && !user) {
    return jsonError("Authentication required", 401);
  }

  if (user && allowedRoles && !allowedRoles.includes(user.role)) {
    return jsonError("Insufficient workspace permissions", 403);
  }

  if (user) {
    return {
      user,
      workspaceId: user.workspaceId
    };
  }

  const mode = getDataPersistenceMode();

  return {
    user,
    workspaceId: selectWorkspaceId(null, workspaceId, mode)
  };
}

export function isResponse(value: unknown): value is NextResponse {
  return value instanceof NextResponse;
}

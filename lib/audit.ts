import { createHash } from "node:crypto";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";

export type AuditOutcome = "success" | "failure" | "denied";

interface AuditInput {
  event: string;
  outcome: AuditOutcome;
  request?: Request;
  workspaceId?: string;
  actorUserId?: string;
  actorEmail?: string;
  metadata?: Record<string, unknown>;
}

function hashIp(request?: Request): string | null {
  if (!request) return null;
  const rawIp = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!rawIp) return null;
  const salt = process.env.AUTH_SECRET || "local-audit-salt";
  return createHash("sha256").update(`${salt}:${rawIp}`).digest("hex");
}

export async function auditSecurityEvent(input: AuditInput): Promise<void> {
  const record = {
    workspace_id: input.workspaceId || null,
    actor_user_id: input.actorUserId || null,
    actor_email: input.actorEmail || null,
    event: input.event,
    outcome: input.outcome,
    request_id: input.request?.headers.get("x-request-id") || null,
    ip_hash: hashIp(input.request),
    metadata: input.metadata || {},
    created_at: new Date().toISOString()
  };

  if (isSupabaseConfigured()) {
    const { error } = await getSupabaseAdmin().from("security_audit_events").insert(record);
    if (error) console.error(JSON.stringify({ level: "error", event: "security.audit.persist_failed", message: error.message }));
    return;
  }

  console.info(JSON.stringify({ level: "info", ...record }));
}

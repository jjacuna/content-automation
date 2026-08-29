import { NextResponse } from "next/server";
import { saveWorkspaceSettings } from "@/lib/data";
import { isResponse, jsonError, resolveRequestContext } from "@/lib/http";
import { workspaceSettingsSchema } from "@/lib/validation";

export async function PATCH(request: Request) {
  const parsed = workspaceSettingsSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return jsonError("Invalid workspace settings", 422, parsed.error.flatten());
  }

  const context = await resolveRequestContext(parsed.data.workspaceId);
  if (isResponse(context)) return context;

  const state = await saveWorkspaceSettings(context.workspaceId, {
    brandName: parsed.data.brandName,
    accentColor: parsed.data.accentColor,
    whiteLabelDomain: parsed.data.whiteLabelDomain,
    apiAccessEnabled: parsed.data.apiAccessEnabled,
    plan: parsed.data.plan
  });

  return NextResponse.json({ success: true, state });
}

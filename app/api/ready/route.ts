import { NextResponse } from "next/server";
import { getDataPersistenceMode } from "@/lib/data";
import { getProductionReadiness } from "@/lib/security";

export const runtime = "nodejs";

export async function GET() {
  const readiness = getProductionReadiness();
  return NextResponse.json(
    {
      ok: readiness.ready,
      persistence: getDataPersistenceMode(),
      checks: readiness.checks,
      release: process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_COMMIT_SHA || "local",
      timestamp: new Date().toISOString()
    },
    { status: readiness.ready ? 200 : 503 }
  );
}

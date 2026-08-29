import { NextResponse } from "next/server";
import { getDataPersistenceMode } from "@/lib/data";
import { productCapabilities, productName } from "@/lib/product";
import { getProductionReadiness } from "@/lib/security";

export const runtime = "nodejs";

export async function GET() {
  const readiness = getProductionReadiness();
  return NextResponse.json({
    ok: true,
    product: productName,
    release: process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_COMMIT_SHA || "local",
    stack: ["Next.js 15", "TypeScript", "TailwindCSS", "Supabase", "OpenAI", "Stripe", "Resend", "Vercel"],
    capabilities: productCapabilities,
    persistence: getDataPersistenceMode(),
    ready: readiness.ready,
    timestamp: new Date().toISOString()
  });
}

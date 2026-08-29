import { NextResponse } from "next/server";
import { getDataPersistenceMode } from "@/lib/data";
import { productCapabilities, productName } from "@/lib/product";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ok: true,
    product: productName,
    stack: ["Next.js 15", "TypeScript", "TailwindCSS", "Supabase", "OpenAI", "Stripe", "Resend", "Vercel"],
    capabilities: productCapabilities,
    persistence: getDataPersistenceMode(),
    timestamp: new Date().toISOString()
  });
}

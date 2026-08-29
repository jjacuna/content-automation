import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

interface RateWindow {
  count: number;
  resetAt: number;
}

const rateWindows = new Map<string, RateWindow>();

function clientIp(request: NextRequest): string {
  return request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function ratePolicy(pathname: string): { limit: number; windowMs: number } {
  if (pathname === "/api/auth/login") return { limit: 8, windowMs: 10 * 60_000 };
  if (pathname.includes("generate") || pathname.includes("/content/sections/") || pathname === "/api/research" || pathname === "/api/growth" || pathname === "/api/revenue") {
    return { limit: 30, windowMs: 60_000 };
  }
  return { limit: 180, windowMs: 60_000 };
}

function rateLimit(request: NextRequest): NextResponse | null {
  const policy = ratePolicy(request.nextUrl.pathname);
  const key = `${clientIp(request)}:${request.nextUrl.pathname}`;
  const now = Date.now();
  const current = rateWindows.get(key);
  const window = !current || current.resetAt <= now ? { count: 0, resetAt: now + policy.windowMs } : current;
  window.count += 1;
  rateWindows.set(key, window);

  if (rateWindows.size > 5_000) {
    for (const [entryKey, entry] of rateWindows.entries()) {
      if (entry.resetAt <= now) rateWindows.delete(entryKey);
    }
  }

  if (window.count <= policy.limit) return null;
  return NextResponse.json(
    { success: false, error: "Too many requests" },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.max(1, Math.ceil((window.resetAt - now) / 1_000)))
      }
    }
  );
}

function hasValidOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    const originUrl = new URL(origin);
    const expectedHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
    return originUrl.host === expectedHost;
  } catch {
    return false;
  }
}

function applySecurityHeaders(response: NextResponse, requestId: string): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co; upgrade-insecure-requests"
  );
  response.headers.set("X-Request-Id", requestId);
  if (process.env.VERCEL_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();
  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith("/api/")) {
    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > 1_000_000) {
      return applySecurityHeaders(NextResponse.json({ success: false, error: "Request body too large" }, { status: 413 }), requestId);
    }

    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      const body = await request.clone().arrayBuffer();
      if (body.byteLength > 1_000_000) {
        return applySecurityHeaders(NextResponse.json({ success: false, error: "Request body too large" }, { status: 413 }), requestId);
      }
    }

    if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !hasValidOrigin(request)) {
      return applySecurityHeaders(NextResponse.json({ success: false, error: "Invalid request origin" }, { status: 403 }), requestId);
    }

    const limited = rateLimit(request);
    if (limited) return applySecurityHeaders(limited, requestId);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);
  let response = NextResponse.next({ request: { headers: requestHeaders } });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (supabaseUrl && supabaseKey) {
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: requestHeaders } });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        }
      }
    });
    await supabase.auth.getUser();
  }
  if (pathname.startsWith("/api/")) response.headers.set("Cache-Control", "no-store");
  return applySecurityHeaders(response, requestId);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};

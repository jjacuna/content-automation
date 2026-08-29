const baseUrl = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
let cookie = "";

async function request(path, init = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    redirect: "manual",
    ...init,
    headers: {
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      ...init.headers
    }
  });
  return response;
}

if (process.env.SMOKE_EMAIL && process.env.SMOKE_PASSWORD) {
  const login = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: process.env.SMOKE_EMAIL, password: process.env.SMOKE_PASSWORD })
  });
  if (login.status !== 200) throw new Error(`Login failed with HTTP ${login.status}`);
  const setCookies = typeof login.headers.getSetCookie === "function" ? login.headers.getSetCookie() : [login.headers.get("set-cookie")].filter(Boolean);
  cookie = setCookies.map((value) => value.split(";")[0]).join("; ");
}

const expectations = [
  ["/api/health", 200],
  ["/api/ready", process.env.SMOKE_REQUIRE_READY === "true" ? 200 : undefined],
  ["/api/admin", 200],
  ["/api/autopilot", 200]
];

const root = await request("/");
if (root.status === 307) {
  const location = root.headers.get("location");
  if (!location?.endsWith("/dashboard")) throw new Error(`/ redirected to an unexpected location: ${location}`);
  const dashboard = await request("/dashboard");
  if (dashboard.status !== 200) throw new Error(`/dashboard returned HTTP ${dashboard.status}`);
} else if (root.status !== 200) {
  throw new Error(`/ returned HTTP ${root.status}`);
}

for (const [path, expected] of expectations) {
  const response = await request(path);
  if (expected === undefined) {
    if (![200, 503].includes(response.status)) throw new Error(`${path} returned HTTP ${response.status}`);
  } else if (response.status !== expected) {
    throw new Error(`${path} returned HTTP ${response.status}, expected ${expected}`);
  }
}

const generated = await request("/api/content/generate", {
  method: "POST",
  body: JSON.stringify({
    sourceType: "idea",
    source: "Turn one practical insight into a complete private-beta content system."
  })
});
if (generated.status !== 200) throw new Error(`/api/content/generate returned HTTP ${generated.status}`);
const payload = await generated.json();
if (payload.campaign?.assets?.length !== 29 || payload.campaign?.calendar?.length !== 30 || payload.campaign?.approvals?.length !== 8) {
  throw new Error("Generation contract changed unexpectedly");
}

console.log(`Smoke passed for ${baseUrl}: 29 assets, 30 calendar days, 8 approvals.`);

import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { defaultLocalAdminEmail, productName } from "@/lib/product";
import { isProductionRuntime } from "@/lib/security";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  const params = await searchParams;

  return (
    <main className="min-h-screen bg-[var(--background)] px-5 py-8 text-[var(--ink)]">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-md items-center">
        <section className="surface w-full p-6">
          <div className="mb-7 flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-md border border-[var(--line)] bg-[#191d23] text-[var(--gold)]">
              <KeyRound size={20} />
            </div>
            <div>
              <h1 className="text-xl font-semibold">{productName}</h1>
              <p className="text-sm text-[var(--muted)]">Sign in to your workspace.</p>
            </div>
          </div>

          <form action="/api/auth/login" method="post" className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm text-[var(--muted)]">Email</span>
              <input
                name="email"
                type="email"
                defaultValue={isProductionRuntime() ? "" : defaultLocalAdminEmail}
                className="h-11 w-full rounded-md border border-[var(--line)] bg-[#0d0f12] px-3 text-sm text-[var(--ink)]"
                required
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm text-[var(--muted)]">Password</span>
              <input
                name="password"
                type="password"
                className="h-11 w-full rounded-md border border-[var(--line)] bg-[#0d0f12] px-3 text-sm text-[var(--ink)]"
                required
              />
            </label>
            {params.error ? <p className="rounded-md border border-[#61352f] bg-[#281714] px-3 py-2 text-sm text-[#ffb5a7]">Invalid credentials.</p> : null}
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[var(--gold)] px-4 text-sm font-semibold text-[#15110a]"
            >
              <KeyRound size={17} />
              Sign in
            </button>
          </form>

          <p className="mt-5 text-xs leading-5 text-[var(--muted)]">
            Supabase Auth is used automatically when Supabase environment variables are configured. Local auth keeps the product runnable during development.
          </p>
        </section>
      </div>
    </main>
  );
}

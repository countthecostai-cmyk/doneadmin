import Link from "next/link";
import { Mark } from "@/components/brand/Mark";
import { Wordmark } from "@/components/brand/Wordmark";
import { NavLinks } from "@/components/NavLinks";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import type { Profile } from "@/lib/database.types";

const ADMIN_LINKS: { href: string; label: string }[] = [
  { href: "/dashboard", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/tasks", label: "Live Jobs" },
  { href: "/admin/doers", label: "Doer Apps" },
  { href: "/admin/disputes", label: "Disputes" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/legal", label: "Agreements" },
  { href: "/admin/support", label: "Support" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/audit-log", label: "Audit Log" },
];

export async function Nav() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: Profile | null = null;
  if (user) {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    profile = data as Profile | null;
  }

  const isAdmin = Boolean(user && profile?.is_admin);

  if (!isAdmin) {
    return (
      <header className="border-b border-neutral-200 bg-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4">
          <Link href="/" className="flex items-center gap-2" aria-label="Done Admin home">
            <Mark variant="admin" className="h-8 w-8 shrink-0" />
            <Wordmark variant="admin" className="text-[26px] leading-none" />
          </Link>
          {user && (
            <form action={signOut}>
              <button className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900">
                Sign out
              </button>
            </form>
          )}
        </nav>
      </header>
    );
  }

  return (
    <aside className="border-b border-neutral-200 bg-white md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
      <div className="flex items-center justify-between px-5 py-4 md:px-6 md:py-6">
        <Link href="/dashboard" className="flex items-center gap-2" aria-label="Done Admin home">
          <Mark variant="admin" className="h-8 w-8 shrink-0" />
          <Wordmark variant="admin" className="text-[26px] leading-none" />
        </Link>
        <form action={signOut} className="md:hidden">
          <button className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900">
            Sign out
          </button>
        </form>
      </div>
      <nav aria-label="Admin sections" className="md:flex-1 md:overflow-y-auto">
        <NavLinks links={ADMIN_LINKS} />
      </nav>
      <div className="hidden border-t border-neutral-200 p-4 md:block">
        <p className="truncate px-2 text-sm font-medium text-neutral-900">{profile?.full_name ?? "Admin"}</p>
        <p className="truncate px-2 text-xs text-neutral-500">{user?.email}</p>
        <form action={signOut} className="mt-3">
          <button className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}

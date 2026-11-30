import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/require-admin";
import { ACTIVE_TASK_STATUSES } from "@/lib/task-state-machine";

export const dynamic = "force-dynamic";

/**
 * Admin home/overview — replaces the old Requester/Doer dashboard entirely.
 * Quick counts + links into the real tooling; the full breakdown lives on
 * /admin/analytics.
 */
export default async function DashboardPage() {
  const gate = await requireAdmin();
  if (!gate.ok && gate.reason === "signed-out") redirect("/sign-in?next=/dashboard");
  if (!gate.ok) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
        <h1 className="mb-2 text-xl font-semibold text-neutral-900">403 — Not authorized</h1>
        <p className="text-sm text-neutral-500">
          This is the Done Admin console. Your account doesn&apos;t have admin access.
        </p>
      </div>
    );
  }

  const supabase = await createClient();

  const [
    activeTasksCount,
    openDisputesCount,
    pendingDoersCount,
    failedPaymentsCount,
    failedPayoutsCount,
    totalUsersCount,
    openSupportTicketsCount,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .in("status", ACTIVE_TASK_STATUSES),
    supabase.from("disputes").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase
      .from("doer_profiles")
      .select("user_id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "failed"),
    supabase.from("payouts").select("id", { count: "exact", head: true }).eq("status", "failed"),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .in("status", ["open", "in_progress"]),
  ]);

  const tiles: { label: string; value: number; href: string; attention: "amber" | "red" | null }[] = [
    {
      label: "Active tasks",
      value: activeTasksCount.count ?? 0,
      href: "/admin/tasks",
      attention: null,
    },
    {
      label: "Open disputes",
      value: openDisputesCount.count ?? 0,
      href: "/admin/disputes",
      attention: (openDisputesCount.count ?? 0) > 0 ? "amber" : null,
    },
    {
      label: "Pending Doer applications",
      value: pendingDoersCount.count ?? 0,
      href: "/admin/doers",
      attention: (pendingDoersCount.count ?? 0) > 0 ? "amber" : null,
    },
    {
      label: "Failed payments",
      value: failedPaymentsCount.count ?? 0,
      href: "/admin/payments",
      attention: (failedPaymentsCount.count ?? 0) > 0 ? "red" : null,
    },
    {
      label: "Failed payouts",
      value: failedPayoutsCount.count ?? 0,
      href: "/admin/payments",
      attention: (failedPayoutsCount.count ?? 0) > 0 ? "red" : null,
    },
    {
      label: "Total users",
      value: totalUsersCount.count ?? 0,
      href: "/admin/users",
      attention: null,
    },
    {
      label: "Open support tickets",
      value: openSupportTicketsCount.count ?? 0,
      href: "/admin/support",
      attention: (openSupportTicketsCount.count ?? 0) > 0 ? "amber" : null,
    },
  ];

  const needsYou = tiles.filter((t) => t.attention).length;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-6 md:px-10 md:py-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
          Hi {gate.profile.full_name?.split(" ")[0] ?? "there"}
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          {needsYou > 0
            ? `${needsYou} thing${needsYou === 1 ? "" : "s"} need${needsYou === 1 ? "s" : ""} your attention.`
            : "All clear. Nothing needs your attention right now."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <Link
            key={tile.label}
            href={tile.href}
            className="group rounded-xl border border-neutral-200 bg-white p-5 transition hover:border-neutral-300 hover:shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm text-neutral-500">{tile.label}</p>
              {tile.attention && (
                <span
                  aria-label="Needs attention"
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${tile.attention === "red" ? "bg-red-500" : "bg-amber-400"}`}
                />
              )}
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-neutral-900">{tile.value}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

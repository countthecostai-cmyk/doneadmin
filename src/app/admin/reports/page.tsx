import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { REPORT_CATEGORIES, type IncidentReport } from "@/lib/legal";
import { ReportReviewForm } from "@/app/admin/reports/ReportReviewForm";

export const dynamic = "force-dynamic";

type Row = IncidentReport & {
  reporter: { full_name: string | null } | null;
  tasks: { id: string; title: string; status: string } | null;
};

const ROLE_LABELS = { requester: "Customer", doer: "Doer", other: "Doer (from pool)" } as const;

/** Problems reported from the task screens: out-of-scope asks, safety, damage, prohibited tasks. */
export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  const { show } = await searchParams;
  const showResolved = show === "all";
  const supabase = await createClient();

  let query = supabase
    .from("incident_reports")
    .select("*, reporter:profiles!incident_reports_reporter_id_fkey(full_name), tasks(id, title, status)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (!showResolved) query = query.neq("status", "resolved");
  const { data, error } = await query;
  const rows = (data as Row[]) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Reports</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Problems Customers and Doers reported. Check the task&apos;s{" "}
            <Link href="/admin/legal?doc=task_scope" className="underline">
              agreed scope
            </Link>{" "}
            before deciding who was responsible.
          </p>
        </div>
        <Link href={showResolved ? "/admin/reports" : "/admin/reports?show=all"} className="text-sm text-neutral-600 underline">
          {showResolved ? "Hide resolved" : "Show resolved too"}
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">Couldn&apos;t load reports: {error.message}</p>}

      <ul className="space-y-4">
        {rows.length === 0 && (
          <p className="rounded-lg border border-neutral-200 bg-white p-4 text-sm text-neutral-500">
            {showResolved ? "No reports yet." : "No open reports."}
          </p>
        )}
        {rows.map((r) => (
          <li key={r.id} className="rounded-lg border border-neutral-200 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium text-neutral-900">{REPORT_CATEGORIES[r.category] ?? r.category}</p>
              <p className="text-xs text-neutral-500">
                {new Date(r.created_at).toLocaleString()} · <span className="capitalize">{r.status}</span>
              </p>
            </div>
            <p className="mt-1 text-sm text-neutral-600">
              From {r.reporter?.full_name ?? "a deleted account"} ({ROLE_LABELS[r.reporter_role]})
              {r.tasks && (
                <>
                  {" "}on{" "}
                  <Link href={`/admin/tasks/${r.tasks.id}`} className="underline">
                    {r.tasks.title}
                  </Link>{" "}
                  ·{" "}
                  <Link href={`/admin/legal?task=${r.tasks.id}`} className="underline">
                    agreements
                  </Link>
                </>
              )}
            </p>
            <p className="mt-2 whitespace-pre-wrap rounded-md bg-neutral-50 p-3 text-sm text-neutral-800">{r.description}</p>
            <ReportReviewForm reportId={r.id} status={r.status} note={r.admin_note} />
          </li>
        ))}
      </ul>
    </div>
  );
}

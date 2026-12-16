import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CONTEXT_LABELS, DOCUMENT_LABELS, type LegalAcceptance, type LegalDocumentKind } from "@/lib/legal";
import { CUSTOMER_TERMS_VERSION, DOER_AGREEMENT_VERSION } from "@/lib/legal-content";

export const dynamic = "force-dynamic";

type Row = LegalAcceptance & {
  profiles: { full_name: string | null } | null;
  tasks: { title: string } | null;
};

const FILTERS: { value: LegalDocumentKind | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "customer_terms", label: "Terms" },
  { value: "doer_agreement", label: "Doer Agreement" },
  { value: "task_scope", label: "Task scope" },
];

/**
 * Every recorded agreement: sign-ups, re-acceptances, and each task's scope
 * confirmed at posting, at acceptance and at every agreed change. Records are
 * append-only in the database (0017); this page only reads them.
 */
export default async function AdminLegalPage({
  searchParams,
}: {
  searchParams: Promise<{ doc?: string; task?: string; user?: string }>;
}) {
  const { doc, task, user } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("legal_acceptances")
    .select("*, profiles!legal_acceptances_user_id_fkey(full_name), tasks(title)")
    .order("accepted_at", { ascending: false })
    .limit(200);
  if (doc && doc !== "all") query = query.eq("document", doc);
  if (task) query = query.eq("task_id", task);
  if (user) query = query.eq("user_id", user);
  const { data, error } = await query;
  const rows = (data as Row[]) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Agreements</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Who agreed to what, and when. Current versions: Terms {CUSTOMER_TERMS_VERSION}, Doer Agreement{" "}
          {DOER_AGREEMENT_VERSION}. Newest 200 shown.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={f.value === "all" ? "/admin/legal" : `/admin/legal?doc=${f.value}`}
            className={`rounded-lg border px-3 py-1.5 ${
              (doc ?? "all") === f.value ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 text-neutral-700"
            }`}
          >
            {f.label}
          </Link>
        ))}
        {(task || user) && (
          <Link href="/admin/legal" className="px-3 py-1.5 text-neutral-500 underline">
            Clear filter
          </Link>
        )}
      </div>

      {error && <p className="text-sm text-red-600">Couldn&apos;t load agreements: {error.message}</p>}

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-neutral-200 text-xs uppercase text-neutral-500">
            <tr>
              <th className="px-3 py-2">When</th>
              <th className="px-3 py-2">Who</th>
              <th className="px-3 py-2">Document</th>
              <th className="px-3 py-2">Version</th>
              <th className="px-3 py-2">How</th>
              <th className="px-3 py-2">Task</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-4 text-neutral-500">
                  No agreements recorded yet.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="whitespace-nowrap px-3 py-2 text-neutral-600">{new Date(r.accepted_at).toLocaleString()}</td>
                <td className="px-3 py-2">
                  {r.user_id ? (
                    <Link href={`/admin/legal?user=${r.user_id}`} className="underline">
                      {r.profiles?.full_name ?? r.user_id.slice(0, 8)}
                    </Link>
                  ) : (
                    <span className="text-neutral-400">Deleted account</span>
                  )}
                </td>
                <td className="px-3 py-2">{DOCUMENT_LABELS[r.document]}</td>
                <td className="px-3 py-2 font-mono text-xs">
                  {r.document === "task_scope" ? `#${r.scope_hash?.slice(0, 8) ?? "—"}` : r.version}
                </td>
                <td className="px-3 py-2">{CONTEXT_LABELS[r.context]}</td>
                <td className="px-3 py-2">
                  {r.task_id ? (
                    <Link href={`/admin/tasks/${r.task_id}`} className="underline">
                      {r.tasks?.title ?? r.task_id.slice(0, 8)}
                    </Link>
                  ) : (
                    "—"
                  )}
                  {r.scope_snapshot && (
                    <details className="mt-1 text-xs text-neutral-600">
                      <summary className="cursor-pointer">What was agreed</summary>
                      <p className="mt-1 whitespace-pre-wrap">{r.scope_snapshot.description || "(no description)"}</p>
                      <p className="mt-1">{r.scope_snapshot.address}</p>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { useActionState } from "react";
import { updateReport } from "@/app/admin/reports/actions";
import type { ReportStatus } from "@/lib/legal";

export function ReportReviewForm({
  reportId,
  status,
  note,
}: {
  reportId: string;
  status: ReportStatus;
  note: string | null;
}) {
  const [state, formAction, pending] = useActionState(updateReport.bind(null, reportId), undefined);
  return (
    <form action={formAction} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
      <select
        name="status"
        defaultValue={status}
        aria-label="Status"
        className="rounded-lg border border-neutral-300 px-2 py-1.5 text-sm"
      >
        <option value="open">Open</option>
        <option value="reviewing">Reviewing</option>
        <option value="resolved">Resolved</option>
      </select>
      <input
        name="admin_note"
        defaultValue={note ?? ""}
        placeholder="Note (what you did)"
        aria-label="Admin note"
        maxLength={2000}
        className="flex-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
      />
      <button
        disabled={pending}
        className="rounded-lg bg-cobalt px-3 py-1.5 text-sm font-medium text-white hover:bg-cobalt-dark disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save"}
      </button>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">Saved</p>}
    </form>
  );
}

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/require-admin";
import { logAdminAction } from "@/lib/audit-log";
import type { ReportStatus } from "@/lib/legal";

const STATUSES: ReportStatus[] = ["open", "reviewing", "resolved"];

/** Move a report along and keep a note. The database lets admins change only these fields (0017). */
export async function updateReport(
  reportId: string,
  _prev: { error?: string; ok?: boolean } | undefined,
  formData: FormData
): Promise<{ error?: string; ok?: boolean }> {
  const gate = await requireAdmin();
  if (!gate.ok) return { error: "You must be an admin to do this." };

  const status = String(formData.get("status") ?? "") as ReportStatus;
  if (!STATUSES.includes(status)) return { error: "Pick a status." };
  const note = String(formData.get("admin_note") ?? "").trim().slice(0, 2000);

  const supabase = await createClient();
  const { error } = await supabase
    .from("incident_reports")
    .update({ status, admin_note: note || null })
    .eq("id", reportId);
  if (error) return { error: error.message };

  await logAdminAction(supabase, gate.userId, "incident_report_update", "incident_report", reportId, {
    status,
    note: note || null,
  });
  revalidatePath("/admin/reports");
  return { ok: true };
}

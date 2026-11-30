"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/require-admin";
import { notify } from "@/lib/notify";
import { logAdminAction } from "@/lib/audit-log";
import { ADVERSE_WAIT_DAYS, businessDaysSince } from "@/lib/vetting";

async function adminClient() {
  const gate = await requireAdmin();
  if (!gate.ok) throw new Error("You must be an admin to do this.");
  return { gate, supabase: await createClient() };
}

function dollarsToCents(v: FormDataEntryValue | null): number | null {
  const n = Number(String(v ?? "").replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > 1000) return null;
  return Math.round(n * 100);
}

export async function updateVettingSettings(formData: FormData): Promise<void> {
  const { gate, supabase } = await adminClient();
  const fullFee = dollarsToCents(formData.get("full_check_fee"));
  const idFee = dollarsToCents(formData.get("id_check_fee"));
  const share = Number(formData.get("max_payout_share_pct"));
  if (fullFee === null || idFee === null || !Number.isInteger(share) || share < 1 || share > 100) {
    throw new Error("Check the numbers: fees in dollars, payout share from 1 to 100.");
  }
  const patch = {
    full_check_fee_cents: fullFee,
    id_check_fee_cents: idFee,
    deduct_id_check_fee: formData.get("deduct_id_check_fee") === "on",
    max_payout_share_pct: share,
  };
  const { error } = await supabase.from("vetting_settings").update(patch).eq("id", true);
  if (error) throw new Error(error.message);
  await logAdminAction(supabase, gate.userId, "vetting_settings_updated", "vetting_settings", null, patch);
  revalidatePath("/admin/vetting");
}

export async function setRegistryCheck(userId: string, result: "clear" | "flagged"): Promise<void> {
  const { gate, supabase } = await adminClient();
  const { error } = await supabase
    .from("doer_profiles")
    .update({
      registry_check_status: result,
      registry_checked_at: new Date().toISOString(),
      registry_checked_by: gate.userId,
    })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  await logAdminAction(supabase, gate.userId, "registry_check_recorded", "doer_profile", userId, { result });
  revalidatePath("/admin/vetting");
  revalidatePath("/admin/doers");
}

export async function approveVettedDoer(userId: string): Promise<void> {
  const { gate, supabase } = await adminClient();
  const { error } = await supabase
    .from("doer_profiles")
    .update({ status: "approved", approved_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  await logAdminAction(supabase, gate.userId, "doer_status_changed", "doer_profile", userId, {
    status: "approved",
    via: "vetting",
  });
  await notify(
    userId,
    "doer_approved",
    "You're approved!",
    "You can now claim open jobs. In-home and other restricted jobs open once your full background check clears."
  );
  revalidatePath("/admin/vetting");
  revalidatePath("/admin/doers");
}

type ReviewStep = "pre_adverse_sent" | "cleared_after_review" | "not_eligible";

const ALLOWED_FROM: Record<ReviewStep, string[]> = {
  pre_adverse_sent: ["needs_review"],
  cleared_after_review: ["needs_review", "pre_adverse_sent"],
  not_eligible: ["pre_adverse_sent"],
};

/**
 * FCRA adverse-action steps for a check Certn didn't clear. An admin sends
 * the notices themselves (with a copy of the report and the summary of
 * rights) and records each step here; the final step is only allowed after
 * the waiting period.
 */
export async function recordReviewStep(checkId: string, step: ReviewStep, formData: FormData): Promise<void> {
  const { gate, supabase } = await adminClient();
  const notes = String(formData.get("admin_notes") ?? "").slice(0, 2000).trim();

  const { data: check, error: readErr } = await supabase
    .from("doer_background_checks")
    .select("id, doer_id, status, pre_adverse_sent_at")
    .eq("id", checkId)
    .maybeSingle();
  if (readErr || !check) throw new Error("Check not found.");
  if (!ALLOWED_FROM[step].includes(check.status)) {
    throw new Error(`Can't go from ${check.status} to ${step}.`);
  }
  if (step === "not_eligible") {
    const sent = check.pre_adverse_sent_at ? new Date(check.pre_adverse_sent_at) : null;
    if (!sent || businessDaysSince(sent, new Date()) < ADVERSE_WAIT_DAYS) {
      throw new Error(`Wait ${ADVERSE_WAIT_DAYS} business days after the pre-adverse notice.`);
    }
  }

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status: step, reviewed_by: gate.userId };
  if (notes) patch.admin_notes = notes;
  if (step === "pre_adverse_sent") patch.pre_adverse_sent_at = now;
  if (step === "not_eligible") patch.adverse_sent_at = now;

  const { error } = await supabase
    .from("doer_background_checks")
    .update(patch)
    .eq("id", checkId)
    .eq("status", check.status);
  if (error) throw new Error(error.message);

  await logAdminAction(supabase, gate.userId, "background_check_review", "doer_background_check", checkId, {
    from: check.status,
    to: step,
  });

  if (step === "pre_adverse_sent") {
    await notify(
      check.doer_id,
      "background_check_pre_adverse",
      "About your background check",
      "We emailed you a copy of your report and your rights. Reply within 5 business days if anything is wrong."
    );
  } else if (step === "not_eligible") {
    await notify(
      check.doer_id,
      "background_check_adverse",
      "Background check decision",
      "You can't take restricted jobs for now. We emailed you the details and your rights."
    );
  }
  revalidatePath("/admin/vetting");
}

export async function setCategoryRestricted(categoryId: string, restricted: boolean): Promise<void> {
  const { gate, supabase } = await adminClient();
  const { error } = await supabase
    .from("categories")
    .update({ requires_full_check: restricted })
    .eq("id", categoryId);
  if (error) throw new Error(error.message);
  await logAdminAction(supabase, gate.userId, "category_restriction_set", "category", categoryId, { restricted });
  revalidatePath("/admin/vetting");
}

/** `null` means "same as its category". */
export async function setTaskTypeRestricted(taskTypeId: string, restricted: boolean | null): Promise<void> {
  const { gate, supabase } = await adminClient();
  const { error } = await supabase
    .from("task_types")
    .update({ requires_full_check: restricted })
    .eq("id", taskTypeId);
  if (error) throw new Error(error.message);
  await logAdminAction(supabase, gate.userId, "task_type_restriction_set", "task_type", taskTypeId, { restricted });
  revalidatePath("/admin/vetting");
}

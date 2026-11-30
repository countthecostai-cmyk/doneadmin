import { createClient } from "@/lib/supabase/server";
import {
  approveVettedDoer,
  recordReviewStep,
  setCategoryRestricted,
  setRegistryCheck,
  setTaskTypeRestricted,
  updateVettingSettings,
} from "./actions";
import {
  ADVERSE_WAIT_DAYS,
  CHECK_STAGE_LABEL,
  REGISTRY_SEARCH_LINKS,
  businessDaysSince,
  centsToDollars,
  type CheckStage,
} from "@/lib/vetting";

export const dynamic = "force-dynamic";

type DoerRow = {
  user_id: string;
  status: "pending" | "approved" | "rejected" | "suspended";
  identity_verified: boolean;
  identity_status: string;
  registry_check_status: "not_started" | "clear" | "flagged";
  vetting_grandfathered: boolean;
  applied_at: string;
  profiles: { full_name: string | null } | null;
};

type CheckRow = {
  id: string;
  doer_id: string;
  status: CheckStage;
  fee_cents: number;
  collected_cents: number;
  provider_result: string | null;
  pre_adverse_sent_at: string | null;
  admin_notes: string | null;
  updated_at: string;
  doer: { full_name: string | null } | null;
};

type Settings = {
  full_check_fee_cents: number;
  id_check_fee_cents: number;
  deduct_id_check_fee: boolean;
  max_payout_share_pct: number;
};

export default async function AdminVettingPage() {
  const supabase = await createClient();

  const [settingsRes, doersRes, checksRes, categoriesRes, taskTypesRes] = await Promise.all([
    supabase.from("vetting_settings").select("*").maybeSingle(),
    supabase
      .from("doer_profiles")
      .select(
        "user_id, status, identity_verified, identity_status, registry_check_status, vetting_grandfathered, applied_at, profiles(full_name)"
      )
      .order("applied_at", { ascending: true }),
    supabase
      .from("doer_background_checks")
      .select(
        "id, doer_id, status, fee_cents, collected_cents, provider_result, pre_adverse_sent_at, admin_notes, updated_at, doer:profiles!doer_background_checks_doer_id_fkey(full_name)"
      )
      .neq("status", "canceled")
      .order("updated_at", { ascending: false }),
    supabase.from("categories").select("id, name, requires_full_check").order("sort_order"),
    supabase.from("task_types").select("id, name, category_id, requires_full_check").order("sort_order"),
  ]);

  if (settingsRes.error && !settingsRes.data) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-neutral-900">Doer vetting</h1>
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Vetting isn&apos;t set up in the database yet. Run migration 0019 from the Done repo, then reload.
        </p>
      </div>
    );
  }

  const settings = settingsRes.data as Settings | null;
  const doers = (doersRes.data as unknown as DoerRow[]) ?? [];
  const checks = (checksRes.data as unknown as CheckRow[]) ?? [];
  const categories = (categoriesRes.data as { id: string; name: string; requires_full_check: boolean }[]) ?? [];
  const taskTypes =
    (taskTypesRes.data as { id: string; name: string; category_id: string; requires_full_check: boolean | null }[]) ??
    [];

  const needsRegistry = doers.filter(
    (d) => d.registry_check_status === "not_started" && d.status !== "rejected" && !d.vetting_grandfathered
  );
  const readyToApprove = doers.filter(
    (d) => d.status === "pending" && d.identity_verified && d.registry_check_status === "clear"
  );
  const reviewChecks = checks.filter((c) => ["needs_review", "pre_adverse_sent"].includes(c.status));
  const counts = checks.reduce<Partial<Record<CheckStage, number>>>((acc, c) => {
    acc[c.status] = (acc[c.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Doer vetting</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Sign-up is free: an ID and selfie check plus a registry search. The full background check fee comes out of
          a Doer&apos;s first payouts. Restricted jobs open once it clears.
        </p>
      </div>

      <Section title={`Registry searches to run (${needsRegistry.length})`}>
        <p className="mb-3 text-sm text-neutral-500">
          Search each name on{" "}
          {REGISTRY_SEARCH_LINKS.map((l, i) => (
            <span key={l.href}>
              {i > 0 && " and "}
              <a href={l.href} target="_blank" rel="noreferrer" className="text-blue-700 underline">
                {l.label}
              </a>
            </span>
          ))}
          . Only mark flagged on a confirmed match.
        </p>
        <List empty="No searches waiting.">
          {needsRegistry.map((d) => (
            <li key={d.user_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium text-neutral-900">{d.profiles?.full_name ?? d.user_id}</p>
                <p className="text-sm text-neutral-500">
                  ID check: {d.identity_verified ? "verified" : d.identity_status.replace("_", " ")} · {d.status}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <form action={setRegistryCheck.bind(null, d.user_id, "clear")}>
                  <Button tone="primary">No match, clear</Button>
                </form>
                <form action={setRegistryCheck.bind(null, d.user_id, "flagged")}>
                  <Button tone="danger">Confirmed match</Button>
                </form>
              </div>
            </li>
          ))}
        </List>
      </Section>

      <Section title={`Ready to approve (${readyToApprove.length})`}>
        <List empty="Nobody is waiting on approval with both checks done.">
          {readyToApprove.map((d) => (
            <li key={d.user_id} className="flex items-center justify-between gap-3 p-4">
              <p className="font-medium text-neutral-900">{d.profiles?.full_name ?? d.user_id}</p>
              <form action={approveVettedDoer.bind(null, d.user_id)}>
                <Button tone="primary">Approve</Button>
              </form>
            </li>
          ))}
        </List>
      </Section>

      <Section title={`Background checks to review (${reviewChecks.length})`}>
        <p className="mb-3 text-sm text-neutral-500">
          Before deciding against a Doer, email them a pre-adverse notice with a copy of their Certn report and the
          FCRA summary of rights, then mark it here. Wait {ADVERSE_WAIT_DAYS} business days for their reply before the
          final notice.
        </p>
        <List empty="Nothing to review.">
          {reviewChecks.map((c) => {
            const waited = c.pre_adverse_sent_at
              ? businessDaysSince(new Date(c.pre_adverse_sent_at), new Date())
              : 0;
            return (
              <li key={c.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-neutral-900">{c.doer?.full_name ?? c.doer_id}</p>
                  <span className="text-xs text-neutral-500">
                    {CHECK_STAGE_LABEL[c.status]}
                    {c.provider_result ? ` · Certn: ${c.provider_result}` : ""}
                    {c.status === "pre_adverse_sent" ? ` · ${waited} business days waited` : ""}
                  </span>
                </div>
                <form className="space-y-2">
                  <textarea
                    name="admin_notes"
                    defaultValue={c.admin_notes ?? ""}
                    rows={2}
                    placeholder="Notes (what you found, what the Doer said)"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button tone="primary" formAction={recordReviewStep.bind(null, c.id, "cleared_after_review")}>
                      Clear after review
                    </Button>
                    {c.status === "needs_review" && (
                      <Button formAction={recordReviewStep.bind(null, c.id, "pre_adverse_sent")}>
                        I sent the pre-adverse notice
                      </Button>
                    )}
                    {c.status === "pre_adverse_sent" && (
                      <Button
                        tone="danger"
                        disabled={waited < ADVERSE_WAIT_DAYS}
                        formAction={recordReviewStep.bind(null, c.id, "not_eligible")}
                      >
                        I sent the final notice
                      </Button>
                    )}
                  </div>
                </form>
              </li>
            );
          })}
        </List>
      </Section>

      <Section title="All background checks">
        <div className="flex flex-wrap gap-2 text-sm">
          {(Object.keys(CHECK_STAGE_LABEL) as CheckStage[])
            .filter((s) => s !== "canceled")
            .map((s) => (
              <span key={s} className="rounded-full bg-neutral-100 px-3 py-1 text-neutral-700">
                {CHECK_STAGE_LABEL[s]}: {counts[s] ?? 0}
              </span>
            ))}
        </div>
      </Section>

      <Section title="Restricted jobs">
        <p className="mb-3 text-sm text-neutral-500">
          Restricted jobs (in-home, kids, seniors, pets left alone, driving people) are hidden from Doers until their
          full check clears. A job type can follow its category or override it.
        </p>
        <List empty="No categories yet.">
          {categories.map((cat) => (
            <li key={cat.id} className="p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium text-neutral-900">{cat.name}</p>
                <form action={setCategoryRestricted.bind(null, cat.id, !cat.requires_full_check)}>
                  <Button tone={cat.requires_full_check ? "danger" : undefined}>
                    {cat.requires_full_check ? "Restricted (tap to open)" : "Open (tap to restrict)"}
                  </Button>
                </form>
              </div>
              <ul className="mt-2 space-y-1 pl-4">
                {taskTypes
                  .filter((t) => t.category_id === cat.id)
                  .map((t) => {
                    const effective = t.requires_full_check ?? cat.requires_full_check;
                    return (
                      <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="text-neutral-700">
                          {t.name}{" "}
                          <span className={effective ? "text-red-700" : "text-neutral-400"}>
                            ({effective ? "restricted" : "open"}
                            {t.requires_full_check === null ? ", from category" : ""})
                          </span>
                        </span>
                        <span className="flex gap-1">
                          <form action={setTaskTypeRestricted.bind(null, t.id, true)}>
                            <SmallButton active={t.requires_full_check === true}>Restrict</SmallButton>
                          </form>
                          <form action={setTaskTypeRestricted.bind(null, t.id, false)}>
                            <SmallButton active={t.requires_full_check === false}>Open</SmallButton>
                          </form>
                          <form action={setTaskTypeRestricted.bind(null, t.id, null)}>
                            <SmallButton active={t.requires_full_check === null}>Same as category</SmallButton>
                          </form>
                        </span>
                      </li>
                    );
                  })}
              </ul>
            </li>
          ))}
        </List>
      </Section>

      {settings && (
        <Section title="Fees">
          <form
            action={updateVettingSettings}
            className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-4 text-sm sm:grid-cols-2"
          >
            <Field label="Full background check fee ($)">
              <input
                name="full_check_fee"
                defaultValue={centsToDollars(settings.full_check_fee_cents)}
                inputMode="decimal"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2"
              />
            </Field>
            <Field label="ID check cost ($)">
              <input
                name="id_check_fee"
                defaultValue={centsToDollars(settings.id_check_fee_cents)}
                inputMode="decimal"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2"
              />
            </Field>
            <Field label="Most of one payout that goes to the fee (%)">
              <input
                name="max_payout_share_pct"
                type="number"
                min={1}
                max={100}
                defaultValue={settings.max_payout_share_pct}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2"
              />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2">
              <input type="checkbox" name="deduct_id_check_fee" defaultChecked={settings.deduct_id_check_fee} />
              Also take the ID check cost from payouts (new Doers only)
            </label>
            <div className="sm:col-span-2">
              <Button tone="primary">Save fees</Button>
            </div>
          </form>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold text-neutral-700">{title}</h2>
      {children}
    </section>
  );
}

function List({ empty, children }: { empty: string; children: React.ReactNode[] }) {
  if (children.length === 0) {
    return <p className="rounded-lg border border-neutral-200 bg-white p-4 text-sm text-neutral-500">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200 bg-white">
      {children}
    </ul>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="space-y-1">
      <span className="block font-medium text-neutral-700">{label}</span>
      {children}
    </label>
  );
}

function Button({
  tone,
  children,
  ...rest
}: { tone?: "primary" | "danger"; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls =
    tone === "primary"
      ? "bg-green-600 text-white hover:bg-green-700"
      : tone === "danger"
        ? "bg-red-600 text-white hover:bg-red-700"
        : "border border-neutral-300 text-neutral-700 hover:bg-neutral-50";
  return (
    <button
      {...rest}
      className={`rounded-lg px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 ${cls}`}
    >
      {children}
    </button>
  );
}

function SmallButton({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <button
      aria-pressed={active}
      className={`rounded px-2 py-0.5 text-xs ${
        active ? "bg-neutral-900 text-white" : "border border-neutral-300 text-neutral-600 hover:bg-neutral-50"
      }`}
    >
      {children}
    </button>
  );
}

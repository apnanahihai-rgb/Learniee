import { redirect } from "next/navigation";

import { ADMIN_CARD, ADMIN_CARD_FLUSH, ADMIN_SECTION_H2, adminTag } from "@/features/admin/components/ui/adminStyles";
import { AdminErrorNote, AdminHead, AdminStack } from "@/features/admin/components/ui/design";
import { getPaymentSetup, type SetupItem } from "@/features/admin/server/paymentSetup.service";
import { GST_RATE_PCT, UPI_FLAT_ABOVE, UPI_FREE_UP_TO, UPI_PCT, UPI_PCT_UP_TO } from "@/lib/transactionCharges";
import { requireAdmin } from "@/lib/verifyAdmin";

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

function Rows({ rows }: { rows: Array<{ label: string; meta?: string; value: React.ReactNode }> }) {
  return (
    <dl className={ADMIN_CARD_FLUSH}>
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-pd-line px-5 py-3.5 first:border-t-0"
        >
          <dt>
            <b className="block font-semibold">{row.label}</b>
            {row.meta && <small className="block break-all text-[13px] text-pd-ink3">{row.meta}</small>}
          </dt>
          <dd className="break-all text-right">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const keyRow = (item: SetupItem) => ({
  label: item.label,
  meta: item.envName,
  value: item.isSet ? (
    <span className={adminTag("violet")}>{item.shown ?? "Set"}</span>
  ) : (
    <span className={adminTag("amber")}>Missing</span>
  ),
});

/** Admin: read-only view of how payments are configured on this server. */
export default async function PaymentSetupPage() {
  if (!(await requireAdmin())) redirect("/login");

  const setup = getPaymentSetup();

  return (
    <AdminStack>
      <AdminHead
        crumbs={[{ label: "Overview", href: "/admin" }, { label: "System" }]}
        title="Payment setup"
        description="How payments are configured on this server. To change anything, edit the server's .env file and restart the app."
      />

      {setup.problems.map((problem) => (
        <AdminErrorNote key={problem}>{problem}</AdminErrorNote>
      ))}

      <section>
        <h2 className={ADMIN_SECTION_H2}>Parent payments (Razorpay)</h2>
        <Rows
          rows={[
            {
              label: "Mode",
              meta: "RAZORPAY_MODE",
              value: (
                <span className={adminTag(setup.mode === "live" ? "violet" : "amber")}>
                  {setup.mode === "live" ? "Live: real money" : setup.mode === "test" ? "Test: no real money" : "Invalid"}
                </span>
              ),
            },
            ...setup.keys.map(keyRow),
            {
              label: "Webhook address",
              meta: "Add this in the Razorpay dashboard",
              value: setup.webhookUrl,
            },
          ]}
        />
      </section>

      <section>
        <h2 className={ADMIN_SECTION_H2}>Charges added to payments</h2>
        <Rows
          rows={[
            { label: "GST", value: `${GST_RATE_PCT}%` },
            { label: "International surcharge", value: `${setup.surchargePercent}%` },
            {
              label: "UPI transaction charge",
              value: `Free up to ${rupees(UPI_FREE_UP_TO)}, ${UPI_PCT}% up to ${rupees(UPI_PCT_UP_TO)}, then ${rupees(UPI_FLAT_ABOVE)}`,
            },
          ]}
        />
      </section>

      <section>
        <h2 className={ADMIN_SECTION_H2}>Teacher payouts (RazorpayX)</h2>
        {!setup.payoutsOn && (
          <p className={`${ADMIN_CARD} mb-3 p-4 text-pd-ink2`}>
            Automatic payouts are off. Marking a payout as paid does not send money from the bank.
          </p>
        )}
        <Rows
          rows={[
            {
              label: "Automatic payouts",
              meta: "RAZORPAYX_ENABLED",
              value: <span className={adminTag(setup.payoutsOn ? "violet" : "gray")}>{setup.payoutsOn ? "On" : "Off"}</span>,
            },
            ...setup.payoutKeys.map(keyRow),
            { label: "Transfer type", meta: "RAZORPAYX_PAYOUT_MODE", value: setup.payoutMode },
            { label: "Webhook address", value: setup.payoutWebhookUrl },
          ]}
        />
      </section>
    </AdminStack>
  );
}

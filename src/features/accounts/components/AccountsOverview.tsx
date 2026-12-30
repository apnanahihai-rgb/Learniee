"use client";

import Link from "next/link";

import type { OngoingCycleRow } from "@/features/accounts/server/export.service";
import { useAccountsLedger } from "@/features/accounts/components/layout/AccountsLedgerContext";
import { OngoingCyclesTable } from "@/features/accounts/components/OngoingCyclesPanel";
import {
  AccountsKpiStrip,
  AccountsPanelHeader,
  ExportLink,
} from "@/features/accounts/components/ui/accountsUi";
import { EXPORT_HREF, currency } from "@/features/accounts/utils/format";
import { useAdminComplaints } from "@/features/admin/hooks/useComplaints";
import { AccountsPanel, accountsButtonClass } from "@/features/accounts/components/ui/accountsUi";

interface AccountsOverviewProps {
  summary: {
    totalTuitionRevenue: number;
    totalDemoRevenue: number;
    totalCommunityRevenue: number;
    totalRevenue: number;
    totalExpense: number;
    netResult: number;
    platformProfit: number;
    totalEnrollments: number;
    dueSoonCount: number;
  };
  ongoingCycleRows: OngoingCycleRow[];
}

/**
 * Accounts landing screen: headline revenue numbers, the three queues that need
 * action (with live counts), and the cycles currently in progress.
 */
export default function AccountsOverview({ summary, ongoingCycleRows }: AccountsOverviewProps) {
  const { summary: ledger } = useAccountsLedger();
  const { complaints } = useAdminComplaints("/api/staff/complaints");

  const openComplaints = complaints.filter((c) => c.status === "OPEN").length;

  return (
    <>
      <AccountsKpiStrip
        items={[
          { label: "Total revenue", value: currency.format(summary.totalRevenue), tone: "good" },
          { label: "Total expense", value: currency.format(summary.totalExpense), tone: "bad" },
          {
            label: summary.netResult >= 0 ? "Net profit" : "Net loss",
            value: currency.format(Math.abs(summary.netResult)),
            tone: summary.netResult >= 0 ? "good" : "bad",
          },
          { label: "Platform profit", value: currency.format(summary.platformProfit), tone: "brand" },
        ]}
      />

      <AccountsKpiStrip
        items={[
          { label: "Tuition revenue", value: currency.format(summary.totalTuitionRevenue) },
          { label: "Demo revenue", value: currency.format(summary.totalDemoRevenue) },
          { label: "Community revenue", value: currency.format(summary.totalCommunityRevenue) },
          {
            label: "Enrollments",
            value: summary.totalEnrollments,
            note: `${summary.dueSoonCount} due within 5 days`,
          },
        ]}
      />

      <AccountsPanel className="overflow-hidden">
        <AccountsPanelHeader
          title="Needs your action"
          actions={
            <>
              <Link href="/accounts/complaints" className={accountsButtonClass("secondary")}>
                Complaints
              </Link>
              <ExportLink href={EXPORT_HREF} />
            </>
          }
        />
        <AccountsKpiStrip
          bare
          items={[
            {
              label: "Verify payouts",
              value: ledger ? ledger.pendingVerificationCount : "—",
              action: (
                <Link href="/accounts/verify" className={accountsButtonClass("secondary")}>
                  Review
                </Link>
              ),
            },
            {
              label: "Payment queue",
              value: ledger ? ledger.queuedForPaymentCount : "—",
              action: (
                <Link href="/accounts/payment-queue" className={accountsButtonClass("secondary")}>
                  Open queue
                </Link>
              ),
            },
            {
              label: "Open complaints",
              value: openComplaints,
              action: (
                <Link href="/accounts/complaints" className={accountsButtonClass("secondary")}>
                  View
                </Link>
              ),
            },
          ]}
        />
      </AccountsPanel>

      <AccountsPanel className="overflow-hidden">
        <AccountsPanelHeader
          title="Ongoing cycles"
          description="Parent paid upfront; payout is decided when the cycle completes."
          actions={
            <Link href="/accounts/cycles" className={accountsButtonClass("secondary")}>
              See all
            </Link>
          }
        />
        <OngoingCyclesTable rows={ongoingCycleRows} variant="compact" />
      </AccountsPanel>
    </>
  );
}

import "server-only";

import { LedgerPayoutStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { round2 } from '@/lib/money';
import { getMoneyReceived } from "./moneyReceived.service";
import { INSTANT_REFUND_REFERENCE_TYPE } from "./enrollmentApproval/instantRefund";
import { TEACHER_FAULT_CREDIT_REF } from "./cycleClose/teacherFaultCredit";

/**
 * Figures for every Accounts screen (Overview and Analytics).
 *
 *  - Revenue: money parents actually paid (`moneyReceived.service.ts`),
 *    including fees for classes not taught yet.
 *  - Expense: teacher pay on the Tuition Ledger (every row except REJECTED, so
 *    it matches the Revenue Ledger) + refunds to Wallet + referral rewards +
 *    manual Wallet credits.
 *  - Platform profit: the ledger's 30% + demo + community revenue.
 */

export interface AccountsAnalyticsRange {
  from?: Date;
  to?: Date;
}

export interface PayoutStatusSlice {
  status: LedgerPayoutStatus;
  amount: number;
  count: number;
}

export interface AccountsAnalytics {
  revenue: {
    tuitionRevenue: number;
    demoRevenue: number;
    communityRevenue: number;
    totalRevenue: number;
  };
  expense: {
    teacherPayouts: number;
    refunds: number;
    referralRewards: number;
    manualWalletCredits: number;
    totalExpense: number;
  };
  profit: {
    /** Ledger Profits (30% of counted classes, `06` #1) + demo + community revenue. */
    platformProfit: number;
  };
  /**
   * Net cash view for the range: totalRevenue - totalExpense. Separate from
   * `profit.platformProfit` (the resolved 70/30 ledger formula) — this also
   * nets out Referral Rewards and manual Wallet credits, which the ledger
   * formula does not subtract from Profits. Exactly one of profit/loss is
   * non-zero for a given range.
   */
  net: {
    profit: number;
    loss: number;
  };
  payoutStatusBreakdown: PayoutStatusSlice[];
}


/** `{ gte, lte }` filter object for a range field, or undefined if the range is fully open. */
function dateFilter(range?: AccountsAnalyticsRange) {
  if (!range || (!range.from && !range.to)) return undefined;

  const filter: { gte?: Date; lte?: Date } = {};
  if (range.from) filter.gte = range.from;
  if (range.to) filter.lte = range.to;
  return filter;
}

export async function getAccountsAnalytics(
  range?: AccountsAnalyticsRange,
): Promise<AccountsAnalytics> {
  const dates = dateFilter(range);
  const ledgerDates = dates ? { transactionDate: dates } : {};

  const refundTypes = ["REFUND_REQUEST", INSTANT_REFUND_REFERENCE_TYPE, TEACHER_FAULT_CREDIT_REF];

  const [received, ledgerAgg, walletAgg, payoutStatusAgg] = await Promise.all([
    getMoneyReceived(dates),
    prisma.tuitionLedgerEntry.aggregate({
      where: { payoutStatus: { not: LedgerPayoutStatus.REJECTED }, ...ledgerDates },
      _sum: { monthlyTeacherPay: true, profits: true },
    }),
    prisma.walletTransaction.groupBy({
      by: ["referenceType", "type"],
      where: {
        referenceType: { in: ["referral", "MANUAL_ADJUSTMENT", ...refundTypes] },
        ...(dates ? { createdAt: dates } : {}),
      },
      _sum: { amount: true },
    }),
    prisma.tuitionLedgerEntry.groupBy({
      by: ["payoutStatus"],
      where: ledgerDates,
      _sum: { monthlyTeacherPay: true },
      _count: { _all: true },
    }),
  ]);

  /** Credits minus any take-backs for these Wallet reference types. */
  const walletNet = (...types: string[]) =>
    walletAgg
      .filter((w) => w.referenceType !== null && types.includes(w.referenceType))
      .reduce((s, w) => s + (w.type === "CREDIT" ? 1 : -1) * Number(w._sum.amount ?? 0), 0);

  const tuitionRevenue = received.tuition;
  const demoRevenue = received.demo;
  const communityRevenue = received.community;
  const teacherPayouts = Number(ledgerAgg._sum.monthlyTeacherPay ?? 0);
  const ledgerProfit = Number(ledgerAgg._sum.profits ?? 0);
  const refunds = walletNet(...refundTypes);
  const referralRewards = walletNet("referral");
  const manualWalletCredits = walletNet("MANUAL_ADJUSTMENT");

  const totalRevenue = tuitionRevenue + demoRevenue + communityRevenue;
  const totalExpense = teacherPayouts + refunds + referralRewards + manualWalletCredits;
  const platformProfit = ledgerProfit + demoRevenue + communityRevenue;
  const netResult = totalRevenue - totalExpense;

  const payoutStatusBreakdown: PayoutStatusSlice[] = payoutStatusAgg.map((row) => ({
    status: row.payoutStatus,
    amount: round2(Number(row._sum.monthlyTeacherPay ?? 0)),
    count: row._count._all,
  }));

  return {
    revenue: {
      tuitionRevenue: round2(tuitionRevenue),
      demoRevenue: round2(demoRevenue),
      communityRevenue: round2(communityRevenue),
      totalRevenue: round2(totalRevenue),
    },
    expense: {
      teacherPayouts: round2(teacherPayouts),
      refunds: round2(refunds),
      referralRewards: round2(referralRewards),
      manualWalletCredits: round2(manualWalletCredits),
      totalExpense: round2(totalExpense),
    },
    profit: {
      platformProfit: round2(platformProfit),
    },
    net: {
      profit: round2(Math.max(0, netResult)),
      loss: round2(Math.max(0, -netResult)),
    },
    payoutStatusBreakdown,
  };
}

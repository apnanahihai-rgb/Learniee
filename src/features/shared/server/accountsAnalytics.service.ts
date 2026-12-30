import "server-only";

import { InvoiceType, LedgerPayoutStatus } from "@prisma/client";

import { TEACHER_FAULT_CREDIT_REF } from "@/features/shared/server/cycleClose/teacherFaultCredit";
import { INSTANT_REFUND_REFERENCE_TYPE } from "@/features/shared/server/enrollmentApproval/instantRefund";

import { prisma } from "@/lib/prisma";
import { round2 } from '@/lib/money';

/**
 * Aggregates for the Accounts/Admin "Analytics" tab.
 *
 *  - Revenue: what parents PAID for a service, from the `Invoice` table (the
 *    one record every payment path writes, card or wallet), dated by
 *    `issuedAt`. Tuition = enrollment + renewal; Demo = paid demos + demo
 *    coupons; Community = community joins. Wallet top-ups are NOT revenue:
 *    they are counted when the wallet money is spent on a service. Amounts
 *    are as charged (GST and fees included). Payments older than invoicing
 *    are picked up from `Enrollment` / `DemoBooking`.
 *  - Expense: realized Teacher Payouts (queued / processing / paid), money
 *    returned to wallets (refunds, missed-class credits), referral rewards
 *    and manual wallet credits.
 *  - Platform profit: 30% ledger profit on realized cycles, plus demo and
 *    community revenue (no teacher share on either).
 *  - Payout status: TEACHER PAY (not the parent's price) by ledger status.
 *
 * This is the ONLY place these totals are computed. The Overview, Demo
 * Bookings, Revenue Ledger and Excel export all read them from here, so do
 * not re-add amounts from table rows elsewhere.
 *
 * Omit `from`/`to` for all time. Ledger rows are scoped by `transactionDate`.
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
    /** Parts of `demoRevenue`: single paid demos and coupon packs. */
    demoBookingRevenue: number;
    demoCouponRevenue: number;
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
    /** 0.30 × Monthly_rate on realized cycles (`06` #1) + demo and community revenue. */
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

/** Wallet `referenceType`s that give a parent their money back. */
const REFUND_REFERENCE_TYPES = [
  "REFUND_REQUEST",
  INSTANT_REFUND_REFERENCE_TYPE,
  TEACHER_FAULT_CREDIT_REF,
];

/**
 * Ledger statuses whose teacher pay / profit are committed. `APPROVED` is the
 * pre-Payment-Queue status, kept so an old row is never silently dropped.
 */
export const REALIZED_PAYOUT_STATUSES: LedgerPayoutStatus[] = [
  LedgerPayoutStatus.QUEUED_FOR_PAYMENT,
  LedgerPayoutStatus.PROCESSING,
  LedgerPayoutStatus.PAID,
  LedgerPayoutStatus.APPROVED,
];

/**
 * Payments that have no Invoice row (made before invoicing existed, or the
 * receipt write failed), so they are still counted once.
 */
async function uninvoicedRevenue(paidAt: ReturnType<typeof dateFilter>) {
  const where = paidAt ? { paidAt } : {};

  const [enrollments, demos, coupons, communities, invoiced] = await Promise.all([
    prisma.enrollment.findMany({ where, select: { id: true, amountPaid: true } }),
    prisma.demoBooking.findMany({
      where: { isPaid: true, razorpayPaymentId: { not: null }, ...where },
      select: { id: true, amount: true },
    }),
    prisma.demoCouponPurchase.findMany({ where, select: { id: true, amount: true } }),
    prisma.communityPayment.findMany({ where, select: { id: true, amountPaid: true } }),
    prisma.invoice.findMany({
      where: {
        referenceType: {
          in: ["ENROLLMENT", "DEMO_BOOKING", "DEMO_COUPON_PURCHASE", "COMMUNITY_PAYMENT"],
        },
      },
      select: { referenceType: true, referenceId: true },
    }),
  ]);

  const done = new Set(invoiced.map((i) => `${i.referenceType}:${i.referenceId}`));
  const missing = <T extends { id: string }>(referenceType: string, rows: T[]) =>
    rows.filter((row) => !done.has(`${referenceType}:${row.id}`));

  return {
    tuition: missing("ENROLLMENT", enrollments).reduce((s, e) => s + Number(e.amountPaid), 0),
    demoBooking: missing("DEMO_BOOKING", demos).reduce((s, d) => s + Number(d.amount ?? 0), 0),
    demoCoupon: missing("DEMO_COUPON_PURCHASE", coupons).reduce((s, c) => s + Number(c.amount), 0),
    community: missing("COMMUNITY_PAYMENT", communities).reduce(
      (s, c) => s + Number(c.amountPaid),
      0,
    ),
  };
}

export async function getAccountsAnalytics(
  range?: AccountsAnalyticsRange,
): Promise<AccountsAnalytics> {
  const period = dateFilter(range);
  const transactionDate = period ? { transactionDate: period } : {};
  const createdAt = period ? { createdAt: period } : {};

  const [invoiceAgg, legacy, ledgerAgg, walletAgg, payoutStatusAgg] = await Promise.all([
    prisma.invoice.groupBy({
      by: ["type"],
      where: period ? { issuedAt: period } : undefined,
      _sum: { amount: true },
    }),
    uninvoicedRevenue(period),
    prisma.tuitionLedgerEntry.aggregate({
      where: { payoutStatus: { in: REALIZED_PAYOUT_STATUSES }, ...transactionDate },
      _sum: { monthlyTeacherPay: true, profits: true },
    }),
    prisma.walletTransaction.groupBy({
      by: ["referenceType", "type"],
      where: {
        referenceType: { in: [...REFUND_REFERENCE_TYPES, "referral", "MANUAL_ADJUSTMENT"] },
        ...createdAt,
      },
      _sum: { amount: true },
    }),
    prisma.tuitionLedgerEntry.groupBy({
      by: ["payoutStatus"],
      where: transactionDate,
      _sum: { monthlyTeacherPay: true },
      _count: { _all: true },
    }),
  ]);

  const invoiced = (...types: InvoiceType[]) =>
    invoiceAgg
      .filter((row) => types.includes(row.type))
      .reduce((sum, row) => sum + Number(row._sum.amount ?? 0), 0);

  // Net of take-backs (a DEBIT under the same reference type).
  const walletNet = (...referenceTypes: string[]) =>
    walletAgg
      .filter((w) => w.referenceType !== null && referenceTypes.includes(w.referenceType))
      .reduce(
        (sum, w) => sum + (w.type === "CREDIT" ? 1 : -1) * Number(w._sum.amount ?? 0),
        0,
      );

  const tuitionRevenue =
    invoiced(InvoiceType.ENROLLMENT_PAYMENT, InvoiceType.CYCLE_RENEWAL_PAYMENT) + legacy.tuition;
  const demoBookingRevenue = invoiced(InvoiceType.DEMO_BOOKING_PAYMENT) + legacy.demoBooking;
  const demoCouponRevenue = invoiced(InvoiceType.DEMO_COUPON_PURCHASE) + legacy.demoCoupon;
  const demoRevenue = demoBookingRevenue + demoCouponRevenue;
  const communityRevenue = invoiced(InvoiceType.COMMUNITY_PAYMENT) + legacy.community;
  const teacherPayouts = Number(ledgerAgg._sum.monthlyTeacherPay ?? 0);
  const refunds = walletNet(...REFUND_REFERENCE_TYPES);
  const referralRewards = walletNet("referral");
  const manualWalletCredits = walletNet("MANUAL_ADJUSTMENT");

  const totalExpense = teacherPayouts + refunds + referralRewards + manualWalletCredits;
  const totalRevenue = tuitionRevenue + demoRevenue + communityRevenue;
  const platformProfit = Number(ledgerAgg._sum.profits ?? 0) + demoRevenue + communityRevenue;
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
      demoBookingRevenue: round2(demoBookingRevenue),
      demoCouponRevenue: round2(demoCouponRevenue),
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

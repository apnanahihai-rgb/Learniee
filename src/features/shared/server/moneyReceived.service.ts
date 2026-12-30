import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * Money parents actually paid (card, UPI or Wallet; GST and charges included).
 * The one source for "revenue" on every Accounts screen. Wallet top-ups are not
 * here: they are prepaid money, counted when it is spent on something.
 */

type DateRange = { gte?: Date; lte?: Date } | undefined;

/** Renewals (cycle 2 onwards). The first payment is `Enrollment.amountPaid`. */
export async function getRenewalPayments(range?: DateRange) {
  const cycles = await prisma.enrollmentCycle.findMany({
    where: { cycleNumber: { gt: 1 }, ...(range ? { createdAt: range } : {}) },
    select: { id: true, enrollmentId: true, price: true },
  });

  // The invoice holds what was really charged; the cycle price is the fallback.
  const invoices = await prisma.invoice.findMany({
    where: { referenceType: "ENROLLMENT_CYCLE", referenceId: { in: cycles.map((c) => c.id) } },
    select: { referenceId: true, amount: true },
  });
  const charged = new Map(invoices.map((i) => [i.referenceId, Number(i.amount)]));

  return cycles.map((c) => ({
    enrollmentId: c.enrollmentId,
    amount: charged.get(c.id) ?? Number(c.price),
  }));
}

export async function getMoneyReceived(range?: DateRange) {
  const paidAt = range ? { paidAt: range } : {};

  const [firstPayments, renewals, demoBookings, demoCoupons, community] = await Promise.all([
    prisma.enrollment.aggregate({ where: paidAt, _sum: { amountPaid: true } }),
    getRenewalPayments(range),
    prisma.demoBooking.aggregate({
      where: { isPaid: true, razorpayPaymentId: { not: null }, ...paidAt },
      _sum: { amount: true },
    }),
    prisma.demoCouponPurchase.aggregate({ where: paidAt, _sum: { amount: true } }),
    prisma.communityPayment.aggregate({ where: paidAt, _sum: { amountPaid: true } }),
  ]);

  return {
    tuition:
      Number(firstPayments._sum.amountPaid ?? 0) + renewals.reduce((s, r) => s + r.amount, 0),
    demo: Number(demoBookings._sum.amount ?? 0) + Number(demoCoupons._sum.amount ?? 0),
    community: Number(community._sum.amountPaid ?? 0),
  };
}

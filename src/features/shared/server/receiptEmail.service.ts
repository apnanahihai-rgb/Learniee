import "server-only";

import type { Invoice } from "@prisma/client";

import { COMPANY_INFO } from "@/lib/companyInfo";
import { prisma } from "@/lib/prisma";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const day = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

/**
 * Queues the payment receipt for a new Invoice. Always sent: it is not subject
 * to notification preferences or Admin's switches. Never throws, because a
 * receipt must not affect a payment that already went through.
 */
export async function queueReceiptEmail(invoice: Invoice) {
  try {
    const parent = await prisma.parentProfile.findUnique({
      where: { id: invoice.payerId },
      select: { email: true, firstName: true },
    });

    if (!parent?.email) return;

    const body = [
      `Hi ${parent.firstName},`,
      "",
      "We received your payment. Thank you.",
      "",
      `Receipt: ${invoice.invoiceNumber}`,
      `Date: ${day.format(invoice.issuedAt)}`,
      `For: ${invoice.description}`,
      `Amount paid: ${money.format(Number(invoice.amount))}`,
      ...(invoice.razorpayPaymentId ? [`Payment ID: ${invoice.razorpayPaymentId}`] : []),
      "",
      COMPANY_INFO.legalName,
    ].join("\n");

    await prisma.emailOutbox.create({
      data: {
        toEmail: parent.email,
        subject: `Payment receipt ${invoice.invoiceNumber}`,
        body,
        link: "/parent/payments",
        footer: `Questions about this payment? Write to ${COMPANY_INFO.email}.`,
      },
    });
  } catch (error) {
    console.error(`Could not queue the receipt for ${invoice.invoiceNumber}:`, error);
  }
}

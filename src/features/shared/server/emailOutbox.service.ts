import "server-only";

import { EmailOutboxStatus, NotificationRecipientRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { sendNotificationEmail } from "@/lib/ses";
import { absoluteUrl } from "@/lib/siteUrl";

import type { CreateNotificationInput } from "./notification.service";

/**
 * Emails are queued in `EmailOutbox` and sent by /api/cron/email-outbox, so a
 * slow or failing SES never delays the action that caused the notification.
 */

const BATCH_SIZE = 200;
const MAX_ATTEMPTS = 5;
/** Keeps us under SES's per-second send rate (14/s by default in production). */
const SEND_GAP_MS = 100;
/** A row still "SENDING" after this long belongs to a run that died. */
const STALE_CLAIM_MS = 10 * 60_000;
const KEEP_SENT_DAYS = 30;

async function emailsByRecipient(inputs: CreateNotificationInput[]) {
  const idsFor = (role: NotificationRecipientRole) => [
    ...new Set(inputs.filter((i) => i.recipientRole === role).map((i) => i.recipientId)),
  ];
  const query = (ids: string[]) => ({
    where: { id: { in: ids } },
    select: { id: true, email: true },
  });

  const [parents, teachers, admins] = await Promise.all([
    prisma.parentProfile.findMany(query(idsFor(NotificationRecipientRole.PARENT))),
    prisma.teacher.findMany(query(idsFor(NotificationRecipientRole.TEACHER))),
    prisma.admin.findMany(query(idsFor(NotificationRecipientRole.ADMIN))),
  ]);

  return new Map([...parents, ...teachers, ...admins].map((row) => [row.id, row.email]));
}

/** Never throws: a queueing failure must not undo the in-app notification. */
export async function queueNotificationEmails(inputs: CreateNotificationInput[]) {
  if (inputs.length === 0) return;

  try {
    const emails = await emailsByRecipient(inputs);
    const data = inputs.flatMap((input) => {
      const toEmail = emails.get(input.recipientId);

      return toEmail
        ? [{ toEmail, subject: input.title, body: input.message, link: input.link ?? null }]
        : [];
    });

    if (data.length > 0) {
      await prisma.emailOutbox.createMany({ data });
    }
  } catch (error) {
    console.error("Could not queue notification emails:", error);
  }
}

/** One cron run. Safe to run on both app copies: each row is claimed first. */
export async function processEmailOutbox() {
  // Without a sender configured, leave the queue alone instead of failing it.
  if (!process.env.SES_FROM_EMAIL?.trim()) {
    return { sent: 0, failed: 0, skipped: "SES_FROM_EMAIL is not set" };
  }

  const now = new Date();

  await prisma.emailOutbox.updateMany({
    where: {
      status: EmailOutboxStatus.SENDING,
      claimedAt: { lt: new Date(now.getTime() - STALE_CLAIM_MS) },
    },
    data: { status: EmailOutboxStatus.PENDING },
  });

  const due = await prisma.emailOutbox.findMany({
    where: { status: EmailOutboxStatus.PENDING, nextAttemptAt: { lte: now } },
    orderBy: { nextAttemptAt: "asc" },
    take: BATCH_SIZE,
  });

  let sent = 0;
  let failed = 0;
  const startedAt = Date.now();

  for (const row of due) {
    // The scheduler gives up after 120 s; the rest goes in the next run.
    if (Date.now() - startedAt > 90_000) break;

    const claim = await prisma.emailOutbox.updateMany({
      where: { id: row.id, status: EmailOutboxStatus.PENDING },
      data: { status: EmailOutboxStatus.SENDING, claimedAt: new Date() },
    });

    if (claim.count === 0) continue;

    try {
      await sendNotificationEmail({
        to: row.toEmail,
        subject: row.subject,
        message: row.body,
        url: row.link ? absoluteUrl(row.link) : null,
        footer: row.footer,
        unsubscribeUrl: row.unsubscribeUrl,
      });
      await prisma.emailOutbox.update({
        where: { id: row.id },
        data: { status: EmailOutboxStatus.SENT, sentAt: new Date(), lastError: null },
      });
      sent += 1;
    } catch (error) {
      const attempts = row.attempts + 1;

      await prisma.emailOutbox.update({
        where: { id: row.id },
        data: {
          status: attempts >= MAX_ATTEMPTS ? EmailOutboxStatus.FAILED : EmailOutboxStatus.PENDING,
          attempts,
          lastError: error instanceof Error ? error.message.slice(0, 500) : "Unknown error",
          // 5, 10, 20, 40 minutes.
          nextAttemptAt: new Date(Date.now() + 5 * 60_000 * 2 ** (attempts - 1)),
        },
      });
      failed += 1;
    }

    await new Promise((resolve) => setTimeout(resolve, SEND_GAP_MS));
  }

  // Old automatic alerts are deleted; broadcast rows stay for their send counts.
  await prisma.emailOutbox.deleteMany({
    where: {
      status: EmailOutboxStatus.SENT,
      broadcastId: null,
      sentAt: { lt: new Date(now.getTime() - KEEP_SENT_DAYS * 24 * 3_600_000) },
    },
  });

  return { sent, failed };
}

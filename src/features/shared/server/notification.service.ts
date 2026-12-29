import "server-only";

import { prisma } from "@/lib/prisma";
import { NotificationRecipientRole, NotificationType } from "@prisma/client";

import {
  NOTIFICATION_CATALOG,
  NOTIFICATION_CATEGORIES,
  typesInCategory,
  type NotificationCategory,
} from "@/features/shared/config/notificationCatalog";

import { resolveDelivery } from "./notificationDelivery";
import { queueNotificationEmails } from "./emailOutbox.service";

/**
 * Notifications. Every trigger in the app writes through this file, so the
 * delivery rules live in one place: Admin's per-type switches, then the
 * user's own choices (see notificationDelivery.ts). Important types are also
 * queued as email.
 *
 * `recipientId` + `recipientRole` is a loosely-typed pointer, the same
 * pattern as `ChatMessage.senderId`.
 */

export interface CreateNotificationInput {
  recipientId: string;
  recipientRole: NotificationRecipientRole;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
}

/**
 * Writes one notification (and queues its email). Callers inside other
 * business logic should wrap this in try/catch: a notification failure must
 * never block the primary action.
 *
 * Returns `null` when the in-app copy is switched off, which is not an error.
 */
export async function createNotification(input: CreateNotificationInput) {
  const { inApp, email } = await resolveDelivery([input]);

  await queueNotificationEmails(email);

  if (inApp.length === 0) {
    return null;
  }

  return prisma.notification.create({ data: toRow(inApp[0]) });
}

/** Batched version for fan-out (e.g. notifying every Admin, or every interested Parent). */
export async function createNotifications(inputs: CreateNotificationInput[]) {
  if (inputs.length === 0) {
    return;
  }

  const { inApp, email } = await resolveDelivery(inputs);

  if (inApp.length > 0) {
    await prisma.notification.createMany({ data: inApp.map(toRow) });
  }

  await queueNotificationEmails(email);
}

function toRow(input: CreateNotificationInput) {
  return {
    recipientId: input.recipientId,
    recipientRole: input.recipientRole,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link ?? null,
  };
}

/**
 * Notifies every Admin row that exists — the Admin action-queue
 * pattern (enrollment approvals, leave requests) is "any Admin can
 * act on it," so every Admin gets the notification rather than
 * picking one. The Admin table is small by design, so this is cheap.
 */
export async function notifyAllAdmins(
  input: Omit<CreateNotificationInput, "recipientId" | "recipientRole">,
) {
  const admins = await prisma.admin.findMany({ select: { id: true } });

  await createNotifications(
    admins.map((admin) => ({
      ...input,
      recipientId: admin.id,
      recipientRole: NotificationRecipientRole.ADMIN,
    })),
  );
}

const DEFAULT_LIST_LIMIT = 30;

/**
 * Newest-first feed for one recipient, optionally one category, plus the total
 * unread count and the category filters that have anything in them.
 */
export async function listNotificationsForRecipient(
  recipientId: string,
  recipientRole: NotificationRecipientRole,
  category?: NotificationCategory,
  limit = DEFAULT_LIST_LIMIT,
) {
  const owner = { recipientId, recipientRole };

  const [items, grouped] = await Promise.all([
    prisma.notification.findMany({
      where: { ...owner, ...(category ? { type: { in: typesInCategory(category) } } : {}) },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    prisma.notification.groupBy({
      by: ["type", "isRead"],
      where: owner,
      _count: { _all: true },
    }),
  ]);

  const unreadCount = grouped
    .filter((row) => !row.isRead)
    .reduce((sum, row) => sum + row._count._all, 0);

  const categories = NOTIFICATION_CATEGORIES.map(({ key, label }) => {
    const rows = grouped.filter((row) => NOTIFICATION_CATALOG[row.type].category === key);

    return {
      key,
      label,
      total: rows.reduce((sum, row) => sum + row._count._all, 0),
      unread: rows.filter((row) => !row.isRead).reduce((sum, row) => sum + row._count._all, 0),
    };
  }).filter((entry) => entry.total > 0);

  return { items, unreadCount, categories };
}

/** Marks one notification read — scoped to the recipient so one user can never mark another's. */
export async function markNotificationRead(
  notificationId: string,
  recipientId: string,
  recipientRole: NotificationRecipientRole,
) {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, recipientId, recipientRole },
    data: { isRead: true, readAt: new Date() },
  });

  return result.count > 0;
}

/** Marks every unread notification read ("mark all read"), optionally only one category. */
export async function markAllNotificationsRead(
  recipientId: string,
  recipientRole: NotificationRecipientRole,
  category?: NotificationCategory,
) {
  await prisma.notification.updateMany({
    where: {
      recipientId,
      recipientRole,
      isRead: false,
      ...(category ? { type: { in: typesInCategory(category) } } : {}),
    },
    data: { isRead: true, readAt: new Date() },
  });
}

/**
 * Marks the unread "new message" notifications of one chat room read for this
 * recipient — called when they open the room, so the dashboard's "new message"
 * card goes away once the message has actually been seen. Matches on the link
 * the notification was created with (`/<role>/chat/<roomId>`).
 */
export async function markChatNotificationsRead(
  recipientId: string,
  recipientRole: NotificationRecipientRole,
  roomId: string,
) {
  const rolePath = recipientRole === NotificationRecipientRole.TEACHER ? "teacher" : "parent";

  await prisma.notification.updateMany({
    where: {
      recipientId,
      recipientRole,
      type: NotificationType.CHAT_MESSAGE,
      isRead: false,
      link: `/${rolePath}/chat/${roomId}`,
    },
    data: { isRead: true, readAt: new Date() },
  });
}

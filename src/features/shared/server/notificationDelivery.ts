import "server-only";

import { NotificationRecipientRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { MANDATORY_TYPES } from "@/features/shared/config/notificationCatalog";

import { loadTypeSwitches } from "./notificationSettings";
import type { CreateNotificationInput } from "./notification.service";

/**
 * Splits notifications into "write to the bell" and "send by email".
 *
 * In-app: Admin switch on, AND (mandatory type OR the user's master toggle
 * and per-type choice are on).
 * Email: Admin switch on, AND (mandatory type OR the user's per-type email
 * choice is on). The master toggle is in-app only.
 */
export async function resolveDelivery(inputs: CreateNotificationInput[]) {
  const types = [...new Set(inputs.map((input) => input.type))];
  const ids = [...new Set(inputs.map((input) => input.recipientId))];
  const idsFor = (role: NotificationRecipientRole) => [
    ...new Set(inputs.filter((i) => i.recipientRole === role).map((i) => i.recipientId)),
  ];
  const parentIds = idsFor(NotificationRecipientRole.PARENT);
  const teacherIds = idsFor(NotificationRecipientRole.TEACHER);

  const [switches, preferences, mutedParents, mutedTeachers] = await Promise.all([
    loadTypeSwitches(types),
    prisma.notificationPreference.findMany({
      where: { recipientId: { in: ids }, type: { in: types } },
    }),
    parentIds.length
      ? prisma.parentProfile.findMany({
          where: { id: { in: parentIds }, notificationsEnabled: false },
          select: { id: true },
        })
      : Promise.resolve([]),
    teacherIds.length
      ? prisma.teacher.findMany({
          where: { id: { in: teacherIds }, notificationsEnabled: false },
          select: { id: true },
        })
      : Promise.resolve([]),
  ]);

  const muted = new Set([...mutedParents, ...mutedTeachers].map((row) => row.id));
  const key = (role: string, id: string, type: string) => `${role}:${id}:${type}`;
  const chosen = new Map(
    preferences.map((p) => [key(p.recipientRole, p.recipientId, p.type), p]),
  );

  const inApp: CreateNotificationInput[] = [];
  const email: CreateNotificationInput[] = [];

  for (const input of inputs) {
    const admin = switches.get(input.type)!;
    const own = chosen.get(key(input.recipientRole, input.recipientId, input.type));
    const mandatory = MANDATORY_TYPES.includes(input.type);

    if (admin.inApp && (mandatory || (!muted.has(input.recipientId) && (own?.inApp ?? true)))) {
      inApp.push(input);
    }

    if (admin.email && (mandatory || (own?.email ?? true))) {
      email.push(input);
    }
  }

  return { inApp, email };
}

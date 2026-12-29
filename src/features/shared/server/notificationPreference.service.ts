import "server-only";

import type { NotificationRecipientRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  isNotificationType,
  MANDATORY_TYPES,
  NOTIFICATION_CATALOG,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_TYPES,
} from "@/features/shared/config/notificationCatalog";

import { loadTypeSwitches } from "./notificationSettings";

const typesForRole = (role: NotificationRecipientRole) =>
  NOTIFICATION_TYPES.filter((type) => NOTIFICATION_CATALOG[type].roles.includes(role));

/** The user's choices, grouped by category. Types Admin switched off entirely are left out. */
export async function getPreferences(recipientId: string, recipientRole: NotificationRecipientRole) {
  const types = typesForRole(recipientRole);
  const [switches, saved] = await Promise.all([
    loadTypeSwitches(types),
    prisma.notificationPreference.findMany({ where: { recipientId, recipientRole } }),
  ]);
  const own = new Map(saved.map((row) => [row.type, row]));

  return NOTIFICATION_CATEGORIES.map(({ key, label }) => ({
    key,
    label,
    types: types
      .filter((type) => NOTIFICATION_CATALOG[type].category === key)
      .filter((type) => switches.get(type)!.inApp || switches.get(type)!.email)
      .map((type) => {
        const admin = switches.get(type)!;
        const locked = MANDATORY_TYPES.includes(type);

        return {
          type,
          label: NOTIFICATION_CATALOG[type].label,
          locked,
          inAppAvailable: admin.inApp,
          emailAvailable: admin.email,
          inApp: admin.inApp && (locked || (own.get(type)?.inApp ?? true)),
          email: admin.email && (locked || (own.get(type)?.email ?? true)),
        };
      }),
  })).filter((category) => category.types.length > 0);
}

/** Saves `[{ type, inApp?, email? }]`. Unknown, other-role and locked types are ignored. */
export async function savePreferences(
  recipientId: string,
  recipientRole: NotificationRecipientRole,
  changes: unknown[],
) {
  const allowed = new Set(typesForRole(recipientRole));
  const writes = changes.flatMap((change) => {
    if (!change || typeof change !== "object") return [];

    const { type, inApp, email } = change as Record<string, unknown>;

    if (!isNotificationType(type) || !allowed.has(type) || MANDATORY_TYPES.includes(type)) {
      return [];
    }

    const data = {
      ...(typeof inApp === "boolean" ? { inApp } : {}),
      ...(typeof email === "boolean" ? { email } : {}),
    };

    if (Object.keys(data).length === 0) return [];

    return [
      prisma.notificationPreference.upsert({
        where: { recipientId_recipientRole_type: { recipientId, recipientRole, type } },
        create: { recipientId, recipientRole, type, ...data },
        update: data,
      }),
    ];
  });

  await prisma.$transaction(writes);
}

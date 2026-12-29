import "server-only";

import type { NotificationType } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { NOTIFICATION_CATALOG } from "@/features/shared/config/notificationCatalog";

export interface TypeSwitches {
  inApp: boolean;
  email: boolean;
}

/** Admin's switches for these types, falling back to the catalog defaults. */
export async function loadTypeSwitches(
  types: NotificationType[],
): Promise<Map<NotificationType, TypeSwitches>> {
  const saved = await prisma.notificationTypeSetting.findMany({ where: { type: { in: types } } });
  const byType = new Map(saved.map((row) => [row.type, row]));

  return new Map(
    types.map((type) => {
      const row = byType.get(type);

      return [
        type,
        {
          inApp: row?.inAppEnabled ?? true,
          email: row?.emailEnabled ?? NOTIFICATION_CATALOG[type].emailByDefault,
        },
      ];
    }),
  );
}

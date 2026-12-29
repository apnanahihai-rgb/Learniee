import { NextResponse } from "next/server";

import { isNotificationCategory } from "@/features/shared/config/notificationCatalog";
import { requireNotificationRecipient } from "@/features/shared/server/notificationAuth";
import { markAllNotificationsRead } from "@/features/shared/server/notification.service";

/**
 * PATCH /api/notifications/mark-all-read
 *
 * Marks every unread notification for the logged-in recipient read.
 * `?category=` limits it to one category.
 */
export async function PATCH(req: Request) {
  try {
    const recipient = await requireNotificationRecipient(req);

    if ("error" in recipient) {
      return recipient.error;
    }

    const category = new URL(req.url).searchParams.get("category");

    await markAllNotificationsRead(
      recipient.recipientId,
      recipient.recipientRole,
      isNotificationCategory(category) ? category : undefined,
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Notifications mark-all-read error:", error);

    return NextResponse.json(
      { error: "Failed to mark notifications as read." },
      { status: 500 },
    );
  }
}

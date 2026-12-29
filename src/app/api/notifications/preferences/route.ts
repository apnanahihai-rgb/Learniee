import { NextResponse } from "next/server";

import { requireNotificationRecipient } from "@/features/shared/server/notificationAuth";
import {
  getPreferences,
  savePreferences,
} from "@/features/shared/server/notificationPreference.service";

/** GET: the logged-in user's per-type notification choices. */
export async function GET(req: Request) {
  try {
    const recipient = await requireNotificationRecipient(req);
    if ("error" in recipient) return recipient.error;

    const categories = await getPreferences(recipient.recipientId, recipient.recipientRole);

    return NextResponse.json({ success: true, categories });
  } catch (error) {
    console.error("Notification preferences GET error:", error);

    return NextResponse.json({ error: "Failed to load your choices." }, { status: 500 });
  }
}

/** PUT { changes: [{ type, inApp?, email? }] } */
export async function PUT(req: Request) {
  try {
    const recipient = await requireNotificationRecipient(req);
    if ("error" in recipient) return recipient.error;

    const body = (await req.json().catch(() => null)) as { changes?: unknown } | null;

    if (!Array.isArray(body?.changes) || body.changes.length > 200) {
      return NextResponse.json({ error: "Send a list of changes." }, { status: 400 });
    }

    await savePreferences(recipient.recipientId, recipient.recipientRole, body.changes);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Notification preferences PUT error:", error);

    return NextResponse.json({ error: "Failed to save your choice." }, { status: 500 });
  }
}

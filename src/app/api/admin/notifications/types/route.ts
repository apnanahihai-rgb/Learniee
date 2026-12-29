import { NextResponse } from "next/server";

import {
  listTypeSettings,
  setTypeSetting,
} from "@/features/admin/server/notificationAdmin.service";
import { runNotificationAdminRoute } from "@/features/admin/server/notificationAdminRoute";

/** GET: every notification type with its app and email switches. */
export async function GET() {
  return runNotificationAdminRoute("Admin notification types GET error", async () =>
    NextResponse.json({ success: true, categories: await listTypeSettings() }),
  );
}

/** PATCH { type, inApp, email } */
export async function PATCH(req: Request) {
  return runNotificationAdminRoute("Admin notification types PATCH error", async (actor) => {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;

    await setTypeSetting(body ?? {}, actor);

    return NextResponse.json({ success: true });
  });
}

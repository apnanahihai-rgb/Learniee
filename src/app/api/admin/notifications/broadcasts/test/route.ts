import { NextResponse } from "next/server";

import { sendTestBroadcast } from "@/features/admin/server/notificationAdmin.service";
import { runNotificationAdminRoute } from "@/features/admin/server/notificationAdminRoute";

/** POST { subject, message }: emails the draft to the signed-in Admin only. */
export async function POST(req: Request) {
  return runNotificationAdminRoute("Admin broadcast test POST error", async (actor) => {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;

    return NextResponse.json({ success: true, ...(await sendTestBroadcast(body ?? {}, actor)) });
  });
}

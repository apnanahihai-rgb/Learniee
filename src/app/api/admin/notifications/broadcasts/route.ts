import { NextResponse } from "next/server";

import { listBroadcasts, sendBroadcast } from "@/features/admin/server/notificationAdmin.service";
import { runNotificationAdminRoute } from "@/features/admin/server/notificationAdminRoute";

/** GET: the groups with their sizes, and the last 20 messages sent. */
export async function GET() {
  return runNotificationAdminRoute("Admin broadcasts GET error", async () =>
    NextResponse.json({ success: true, ...(await listBroadcasts()) }),
  );
}

/** POST { subject, message, audiences[], showInApp } */
export async function POST(req: Request) {
  return runNotificationAdminRoute("Admin broadcasts POST error", async (actor) => {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;

    return NextResponse.json(
      { success: true, ...(await sendBroadcast(body ?? {}, actor)) },
      { status: 201 },
    );
  });
}

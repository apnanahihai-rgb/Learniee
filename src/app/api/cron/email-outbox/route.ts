import { NextResponse } from "next/server";

import { requireCronAuth } from "@/lib/cronAuth";
import { processEmailOutbox } from "@/features/shared/server/emailOutbox.service";

/** GET: sends queued notification and announcement emails (scheduler, every minute). */
export async function GET(req: Request) {
  try {
    const denied = requireCronAuth(req);
    if (denied) return denied;

    return NextResponse.json({ success: true, ...(await processEmailOutbox()) });
  } catch (error) {
    console.error("Email outbox cron error:", error);

    return NextResponse.json({ error: "Failed to send queued emails." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { requireCronAuth } from "@/lib/cronAuth";

import { runRecordingSync } from "@/features/shared/server/classRecording.service";

/**
 * GET /api/cron/recordings-sync
 *
 * Copies new class recordings from Google Drive to S3 and deletes old ones.
 * Called every 15 minutes by `scheduler/scheduler.sh`. Idempotent. Answers 500
 * when any recording failed, so the scheduler raises an alert.
 *
 * Auth: `Authorization: Bearer ${CRON_SECRET}`, same as the other cron routes.
 */
export async function GET(req: Request) {
  try {
    const denied = requireCronAuth(req);
    if (denied) return denied;

    const result = await runRecordingSync();

    return NextResponse.json(
      { success: result.errors === 0, ...result },
      { status: result.errors === 0 ? 200 : 500 },
    );
  } catch (error) {
    console.error("Recordings sync cron error:", error);

    return NextResponse.json({ error: "Failed to sync recordings." }, { status: 500 });
  }
}

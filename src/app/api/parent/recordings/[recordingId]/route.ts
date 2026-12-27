import { NextResponse } from "next/server";

import { requireParentId } from "@/features/parent/server/auth";
import { findParentRecordings } from "@/features/parent/server/recordings.service";
import { createPresignedFileLink } from "@/lib/s3";

/** Long enough to watch a whole class, including skipping around. */
const PLAY_LINK_SECONDS = 3 * 60 * 60;

/** GET ?enrollmentId=<id> — a temporary link that plays one recording. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ recordingId: string }> },
) {
  try {
    const parent = await requireParentId(req);

    if ("error" in parent) return parent.error;

    const { recordingId } = await params;
    const enrollmentId = new URL(req.url).searchParams.get("enrollmentId");
    const rows = enrollmentId
      ? await findParentRecordings(parent.parentId, enrollmentId)
      : null;
    const recording = rows?.find((r) => r.id === recordingId);

    if (!recording?.s3Key) {
      return NextResponse.json({ error: "This recording is no longer available." }, { status: 404 });
    }

    const url = await createPresignedFileLink(
      recording.s3Key,
      { fileName: "class-recording.mp4", contentType: "video/mp4", download: false },
      PLAY_LINK_SECONDS,
    );

    return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Play recording error:", error);

    return NextResponse.json({ error: "Failed to open the recording." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";

import { requireParentId } from "@/features/parent/server/auth";
import { listParentRecordings } from "@/features/parent/server/recordings.service";

/** GET ?enrollmentId=<id> — recordings this Parent can watch for that enrollment. */
export async function GET(req: Request) {
  try {
    const parent = await requireParentId(req);

    if ("error" in parent) return parent.error;

    const enrollmentId = new URL(req.url).searchParams.get("enrollmentId");

    if (!enrollmentId) {
      return NextResponse.json({ error: "enrollmentId is required." }, { status: 400 });
    }

    const recordings = await listParentRecordings(parent.parentId, enrollmentId);

    if (!recordings) {
      return NextResponse.json({ error: "Enrollment not found." }, { status: 404 });
    }

    return NextResponse.json({ recordings });
  } catch (error) {
    console.error("List recordings error:", error);

    return NextResponse.json({ error: "Failed to load recordings." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";

import { requireTeacherId } from "@/features/teacher/server/auth";
import { cancelDemoByTeacher, DemoCancelError } from "@/features/shared/server/demoCancel.service";
import { parseJsonBody } from "@/lib/validation";

const schema = z.object({
  reason: z
    .string({ error: "Tell the parent why you are cancelling." })
    .trim()
    .min(5, "Write a reason of at least 5 characters.")
    .max(300, "Keep the reason under 300 characters."),
});

/** POST /api/teacher/demo-bookings/[bookingId]/cancel — body: { reason } */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  try {
    const { bookingId } = await params;

    const teacher = await requireTeacherId(req);

    if ("error" in teacher) return teacher.error;

    const parsed = await parseJsonBody(req, schema);

    if ("error" in parsed) return parsed.error;

    await cancelDemoByTeacher(teacher.teacherId, bookingId, parsed.data.reason);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof DemoCancelError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error("Teacher demo cancel error:", error);

    return NextResponse.json({ error: "Failed to cancel the demo." }, { status: 500 });
  }
}

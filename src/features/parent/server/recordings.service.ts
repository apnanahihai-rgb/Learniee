import "server-only";

import { ClassSessionStatus, EnrollmentStatus } from "@prisma/client";

import { isGroupType } from "@/features/courses/utils/groupClass";
import { SESSION_POLICY } from "@/lib/platformConfig";
import { prisma } from "@/lib/prisma";

const DAY = 24 * 60 * 60_000;

/**
 * The recordings a Parent may watch for one of their enrollments: stored in S3
 * and from a class within the viewing period. Null when the enrollment is not
 * theirs. This is the ONE access rule for both the list and playback.
 */
export async function findParentRecordings(parentId: string, enrollmentId: string) {
  const enrollment = await prisma.enrollment.findFirst({
    where: {
      id: enrollmentId,
      parentId,
      isLegacy: false,
      status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
    },
    select: { id: true, courseId: true, course: { select: { type: true } } },
  });

  if (!enrollment) return null;

  const now = new Date();
  const since = new Date(now.getTime() - SESSION_POLICY.recordingParentViewDays * DAY);
  let scope: { enrollmentId: string | null; courseId?: string; classStartsAt?: { in: Date[] } } = {
    enrollmentId: enrollment.id,
  };

  if (isGroupType(enrollment.course.type)) {
    // A group class: every class this child has a place in.
    const sessions = await prisma.classSession.findMany({
      where: {
        enrollmentId: enrollment.id,
        status: { notIn: [ClassSessionStatus.CANCELLED, ClassSessionStatus.EXCUSED] },
        startsAt: { gt: since, lte: now },
      },
      select: { startsAt: true },
    });

    scope = {
      enrollmentId: null,
      courseId: enrollment.courseId,
      classStartsAt: { in: sessions.map((s) => s.startsAt as Date) },
    };
  }

  return prisma.classRecording.findMany({
    where: { AND: [scope, { storedAt: { not: null }, classStartsAt: { gt: since } }] },
    orderBy: [{ classStartsAt: "desc" }, { startedAt: "asc" }],
    select: { id: true, s3Key: true, classStartsAt: true },
  });
}

export async function listParentRecordings(parentId: string, enrollmentId: string) {
  const rows = await findParentRecordings(parentId, enrollmentId);

  if (!rows) return null;

  return rows.map((row) => {
    // A class can have more than one file (recording stopped and started).
    const sameClass = rows.filter((r) => r.classStartsAt.getTime() === row.classStartsAt.getTime());

    return {
      id: row.id,
      classStartsAt: row.classStartsAt.toISOString(),
      availableUntil: new Date(
        row.classStartsAt.getTime() + SESSION_POLICY.recordingParentViewDays * DAY,
      ).toISOString(),
      part: sameClass.length > 1 ? sameClass.indexOf(row) + 1 : null,
    };
  });
}

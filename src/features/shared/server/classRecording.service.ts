import "server-only";

import { Readable } from "stream";
import type { ReadableStream as NodeWebStream } from "stream/web";

import { isGroupType } from "@/features/courses/utils/groupClass";
import {
  deleteDriveFile,
  downloadDriveFile,
  getDriveFileSize,
  getMeetOrganizers,
  isGoogleMeetEnabled,
  listConferenceRecordings,
  listRoomConferences,
  trashDriveFile,
} from "@/lib/googleMeet";
import { SESSION_POLICY } from "@/lib/platformConfig";
import { prisma } from "@/lib/prisma";
import { deleteS3Object, getS3ObjectSize, uploadStreamToS3 } from "@/lib/s3";

/**
 * The recording pipeline, run by `/api/cron/recordings-sync`:
 *   1. delete recordings older than the retention period (S3, Drive, row)
 *   2. find new recordings of recent classes (Meet API)
 *   3. copy them from Drive to S3
 *   4. move the Drive original to the bin, only after the copy is verified
 * Safe to run any number of times. One recording failing never stops the rest.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How far back to look for recordings of a class. */
const DISCOVERY_DAYS = 3;
/** Once a class has a recording, stop re-checking its room after this long. */
const SETTLED_AFTER_MS = 6 * HOUR;
/** A failed copy is tried again after this long. */
const RETRY_AFTER_MS = 30 * MINUTE;
/** No new copy is started after this (the scheduler waits 120 s). */
const COPY_BUDGET_MS = 60_000;

export interface RecordingSyncResult {
  found: number;
  copied: number;
  removedFromDrive: number;
  deleted: number;
  errors: number;
}

function message(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 300);
}

async function deleteExpired(now: Date, result: RecordingSyncResult) {
  const cutoff = new Date(now.getTime() - SESSION_POLICY.recordingRetentionDays * DAY);
  const rows = await prisma.classRecording.findMany({
    where: { classStartsAt: { lt: cutoff } },
    take: 100,
  });

  for (const row of rows) {
    try {
      if (row.s3Key) await deleteS3Object(row.s3Key);
      if (!row.driveRemovedAt) await deleteDriveFile(row.driveFileId, row.organizerEmail);

      await prisma.classRecording.delete({ where: { id: row.id } });
      result.deleted++;
    } catch (err) {
      result.errors++;
      console.error(`Recording ${row.id}: delete failed:`, message(err));
    }
  }
}

async function discover(now: Date, result: RecordingSyncResult) {
  const sessions = await prisma.classSession.findMany({
    where: {
      meetSpaceName: { not: null },
      startsAt: { gte: new Date(now.getTime() - DISCOVERY_DAYS * DAY) },
      endsAt: { lte: now },
    },
    select: {
      meetSpaceName: true,
      meetOrganizerEmail: true,
      startsAt: true,
      endsAt: true,
      enrollmentId: true,
      enrollment: { select: { courseId: true, course: { select: { type: true } } } },
    },
  });

  // A group class is one room shared by many sessions: look at it once.
  const rooms = new Map(sessions.map((s) => [`${s.meetSpaceName} ${s.startsAt?.getTime()}`, s]));
  const known = await prisma.classRecording.findMany({
    where: { meetSpaceName: { in: sessions.map((s) => s.meetSpaceName as string) } },
    select: { meetSpaceName: true },
  });
  const recorded = new Set(known.map((r) => r.meetSpaceName));

  for (const room of rooms.values()) {
    const { meetSpaceName, startsAt, endsAt } = room;
    const organizer = room.meetOrganizerEmail ?? getMeetOrganizers()[0];

    if (!meetSpaceName || !startsAt || !endsAt || !organizer) continue;
    if (recorded.has(meetSpaceName) && now.getTime() - endsAt.getTime() > SETTLED_AFTER_MS) continue;

    try {
      for (const conference of await listRoomConferences(meetSpaceName, organizer)) {
        // The room link stays open: ignore meetings held outside this class.
        const began = conference.startTime ? Date.parse(conference.startTime) : NaN;

        if (!(began >= startsAt.getTime() - 30 * MINUTE && began <= endsAt.getTime() + HOUR)) {
          continue;
        }

        const files = (await listConferenceRecordings(conference.name, organizer)).filter(
          (r) => r.state === "FILE_GENERATED" && r.driveDestination?.file,
        );

        if (files.length === 0) continue;

        const created = await prisma.classRecording.createMany({
          data: files.map((r) => ({
            meetRecordingName: r.name,
            meetSpaceName,
            courseId: room.enrollment.courseId,
            enrollmentId: isGroupType(room.enrollment.course.type) ? null : room.enrollmentId,
            classStartsAt: startsAt,
            startedAt: r.startTime ? new Date(r.startTime) : null,
            endedAt: r.endTime ? new Date(r.endTime) : null,
            driveFileId: r.driveDestination!.file!,
            organizerEmail: organizer,
          })),
          skipDuplicates: true,
        });

        result.found += created.count;
      }
    } catch (err) {
      result.errors++;
      console.error(`Recording search failed for ${meetSpaceName}:`, message(err));
    }
  }
}

async function copyToS3(now: Date, result: RecordingSyncResult) {
  const startedAt = Date.now();
  const pending = await prisma.classRecording.findMany({
    where: {
      storedAt: null,
      OR: [{ attemptedAt: null }, { attemptedAt: { lt: new Date(now.getTime() - RETRY_AFTER_MS) } }],
    },
    orderBy: { classStartsAt: "asc" },
    take: 20,
  });

  for (const row of pending) {
    if (Date.now() - startedAt > COPY_BUDGET_MS) break;

    // Claim it, so the other app copy cannot upload the same file.
    const claimed = await prisma.classRecording.updateMany({
      where: { id: row.id, storedAt: null, attemptedAt: row.attemptedAt },
      data: { attemptedAt: new Date() },
    });

    if (claimed.count !== 1) continue;

    try {
      const size = await getDriveFileSize(row.driveFileId, row.organizerEmail);
      const download = await downloadDriveFile(row.driveFileId, row.organizerEmail);

      if (!download.body) throw new Error("Google Drive returned an empty download.");

      const stream = Readable.fromWeb(download.body as unknown as NodeWebStream);
      const s3Key = `recordings/${row.courseId}/${row.id}.mp4`;

      try {
        await uploadStreamToS3(s3Key, stream, size, "video/mp4");
      } finally {
        stream.destroy();
      }

      // The Drive original is removed next, so be sure the copy is whole.
      if ((await getS3ObjectSize(s3Key)) !== size) {
        throw new Error("The copy in S3 is incomplete.");
      }

      await prisma.classRecording.update({
        where: { id: row.id },
        data: { s3Key, sizeBytes: BigInt(size), storedAt: new Date(), lastError: null },
      });
      result.copied++;
    } catch (err) {
      result.errors++;
      console.error(`Recording ${row.id}: copy to S3 failed:`, message(err));
      await prisma.classRecording.update({
        where: { id: row.id },
        data: { lastError: message(err) },
      });
    }
  }
}

async function removeDriveOriginals(result: RecordingSyncResult) {
  const rows = await prisma.classRecording.findMany({
    where: { storedAt: { not: null }, driveRemovedAt: null },
    take: 20,
  });

  for (const row of rows) {
    try {
      await trashDriveFile(row.driveFileId, row.organizerEmail);
      await prisma.classRecording.update({
        where: { id: row.id },
        data: { driveRemovedAt: new Date() },
      });
      result.removedFromDrive++;
    } catch (err) {
      result.errors++;
      console.error(`Recording ${row.id}: Drive cleanup failed:`, message(err));
    }
  }
}

export async function runRecordingSync(now: Date = new Date()): Promise<RecordingSyncResult> {
  const result = { found: 0, copied: 0, removedFromDrive: 0, deleted: 0, errors: 0 };

  await deleteExpired(now, result);

  if (isGoogleMeetEnabled()) {
    await discover(now, result);
    await copyToS3(now, result);
    await removeDriveOriginals(result);
  }

  return result;
}

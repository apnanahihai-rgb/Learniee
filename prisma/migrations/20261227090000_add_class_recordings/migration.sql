-- Class recordings (Google Meet -> S3). Additive only.
CREATE TABLE "ClassRecording" (
    "id" TEXT NOT NULL,
    "meetRecordingName" TEXT NOT NULL,
    "meetSpaceName" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "enrollmentId" TEXT,
    "classStartsAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "driveFileId" TEXT NOT NULL,
    "organizerEmail" TEXT NOT NULL,
    "s3Key" TEXT,
    "sizeBytes" BIGINT,
    "storedAt" TIMESTAMP(3),
    "driveRemovedAt" TIMESTAMP(3),
    "attemptedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassRecording_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClassRecording_meetRecordingName_key" ON "ClassRecording"("meetRecordingName");
CREATE INDEX "ClassRecording_enrollmentId_classStartsAt_idx" ON "ClassRecording"("enrollmentId", "classStartsAt");
CREATE INDEX "ClassRecording_courseId_classStartsAt_idx" ON "ClassRecording"("courseId", "classStartsAt");
CREATE INDEX "ClassRecording_classStartsAt_idx" ON "ClassRecording"("classStartsAt");
CREATE INDEX "ClassRecording_meetSpaceName_idx" ON "ClassRecording"("meetSpaceName");

-- Realtime change feed (see 20261014090000_add_realtime_change_notify)
CREATE TRIGGER "learniee_realtime_notify"
  AFTER INSERT OR UPDATE OR DELETE ON "ClassRecording"
  FOR EACH ROW EXECUTE FUNCTION "learniee_notify_change"();

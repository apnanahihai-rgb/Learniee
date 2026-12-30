-- AlterTable
ALTER TABLE "DemoBooking" ADD COLUMN "cancelledAt" TIMESTAMP(3),
ADD COLUMN "cancelReason" TEXT;

-- A cancelled demo must not block booking the same teacher/subject/child again.
DROP INDEX "DemoBooking_teacherId_subject_studentId_key";

CREATE INDEX "DemoBooking_teacherId_subject_studentId_idx" ON "DemoBooking"("teacherId", "subject", "studentId");

CREATE UNIQUE INDEX "DemoBooking_active_teacher_subject_student_key"
  ON "DemoBooking"("teacherId", "subject", "studentId")
  WHERE "status" <> 'CANCELLED';

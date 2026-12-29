-- ID numbers, parent favourites and company papers. Additive only.

-- ParentProfile.publicNo: existing rows are numbered oldest first.
CREATE SEQUENCE "ParentProfile_publicNo_seq" AS integer;
ALTER TABLE "ParentProfile" ADD COLUMN "publicNo" INTEGER;
UPDATE "ParentProfile" AS t SET "publicNo" = n.rn
  FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS rn FROM "ParentProfile") AS n
  WHERE t."id" = n."id";
SELECT setval('"ParentProfile_publicNo_seq"', COALESCE((SELECT MAX("publicNo") FROM "ParentProfile"), 0) + 1, false);
ALTER TABLE "ParentProfile" ALTER COLUMN "publicNo" SET DEFAULT nextval('"ParentProfile_publicNo_seq"');
ALTER TABLE "ParentProfile" ALTER COLUMN "publicNo" SET NOT NULL;
ALTER SEQUENCE "ParentProfile_publicNo_seq" OWNED BY "ParentProfile"."publicNo";
CREATE UNIQUE INDEX "ParentProfile_publicNo_key" ON "ParentProfile"("publicNo");

-- Student.publicNo: existing rows are numbered oldest first.
CREATE SEQUENCE "Student_publicNo_seq" AS integer;
ALTER TABLE "Student" ADD COLUMN "publicNo" INTEGER;
UPDATE "Student" AS t SET "publicNo" = n.rn
  FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS rn FROM "Student") AS n
  WHERE t."id" = n."id";
SELECT setval('"Student_publicNo_seq"', COALESCE((SELECT MAX("publicNo") FROM "Student"), 0) + 1, false);
ALTER TABLE "Student" ALTER COLUMN "publicNo" SET DEFAULT nextval('"Student_publicNo_seq"');
ALTER TABLE "Student" ALTER COLUMN "publicNo" SET NOT NULL;
ALTER SEQUENCE "Student_publicNo_seq" OWNED BY "Student"."publicNo";
CREATE UNIQUE INDEX "Student_publicNo_key" ON "Student"("publicNo");

-- Teacher.publicNo: existing rows are numbered oldest first.
CREATE SEQUENCE "Teacher_publicNo_seq" AS integer;
ALTER TABLE "Teacher" ADD COLUMN "publicNo" INTEGER;
UPDATE "Teacher" AS t SET "publicNo" = n.rn
  FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS rn FROM "Teacher") AS n
  WHERE t."id" = n."id";
SELECT setval('"Teacher_publicNo_seq"', COALESCE((SELECT MAX("publicNo") FROM "Teacher"), 0) + 1, false);
ALTER TABLE "Teacher" ALTER COLUMN "publicNo" SET DEFAULT nextval('"Teacher_publicNo_seq"');
ALTER TABLE "Teacher" ALTER COLUMN "publicNo" SET NOT NULL;
ALTER SEQUENCE "Teacher_publicNo_seq" OWNED BY "Teacher"."publicNo";
CREATE UNIQUE INDEX "Teacher_publicNo_key" ON "Teacher"("publicNo");

-- Enrollment.publicNo: existing rows are numbered oldest first.
CREATE SEQUENCE "Enrollment_publicNo_seq" AS integer;
ALTER TABLE "Enrollment" ADD COLUMN "publicNo" INTEGER;
UPDATE "Enrollment" AS t SET "publicNo" = n.rn
  FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS rn FROM "Enrollment") AS n
  WHERE t."id" = n."id";
SELECT setval('"Enrollment_publicNo_seq"', COALESCE((SELECT MAX("publicNo") FROM "Enrollment"), 0) + 1, false);
ALTER TABLE "Enrollment" ALTER COLUMN "publicNo" SET DEFAULT nextval('"Enrollment_publicNo_seq"');
ALTER TABLE "Enrollment" ALTER COLUMN "publicNo" SET NOT NULL;
ALTER SEQUENCE "Enrollment_publicNo_seq" OWNED BY "Enrollment"."publicNo";
CREATE UNIQUE INDEX "Enrollment_publicNo_key" ON "Enrollment"("publicNo");

CREATE TABLE "FavouriteCourse" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FavouriteCourse_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FavouriteCourse_parentId_courseId_key" ON "FavouriteCourse"("parentId", "courseId");
CREATE INDEX "FavouriteCourse_courseId_idx" ON "FavouriteCourse"("courseId");
ALTER TABLE "FavouriteCourse" ADD CONSTRAINT "FavouriteCourse_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FavouriteCourse" ADD CONSTRAINT "FavouriteCourse_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "FavouriteTeacher" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FavouriteTeacher_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FavouriteTeacher_parentId_teacherId_key" ON "FavouriteTeacher"("parentId", "teacherId");
CREATE INDEX "FavouriteTeacher_teacherId_idx" ON "FavouriteTeacher"("teacherId");
ALTER TABLE "FavouriteTeacher" ADD CONSTRAINT "FavouriteTeacher_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FavouriteTeacher" ADD CONSTRAINT "FavouriteTeacher_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "CompanyDocAudience" AS ENUM ('TEACHER', 'STAFF', 'PARENT');

CREATE TABLE "CompanyDocument" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "fileKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER,
    "audiences" "CompanyDocAudience"[],
    "uploadedBySub" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyDocument_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CompanyDocument_createdAt_idx" ON "CompanyDocument"("createdAt");

-- Realtime change feed (see 20261014090000_add_realtime_change_notify)
CREATE TRIGGER "learniee_realtime_notify"
  AFTER INSERT OR UPDATE OR DELETE ON "FavouriteCourse"
  FOR EACH ROW EXECUTE FUNCTION "learniee_notify_change"();
CREATE TRIGGER "learniee_realtime_notify"
  AFTER INSERT OR UPDATE OR DELETE ON "FavouriteTeacher"
  FOR EACH ROW EXECUTE FUNCTION "learniee_notify_change"();
CREATE TRIGGER "learniee_realtime_notify"
  AFTER INSERT OR UPDATE OR DELETE ON "CompanyDocument"
  FOR EACH ROW EXECUTE FUNCTION "learniee_notify_change"();

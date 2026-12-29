import "server-only";

import { prisma } from "@/lib/prisma";

export type FavouriteKind = "course" | "teacher";

export async function getFavouriteIds(parentId: string) {
  const [courses, teachers] = await Promise.all([
    prisma.favouriteCourse.findMany({ where: { parentId }, select: { courseId: true } }),
    prisma.favouriteTeacher.findMany({ where: { parentId }, select: { teacherId: true } }),
  ]);

  return {
    courseIds: courses.map((row) => row.courseId),
    teacherIds: teachers.map((row) => row.teacherId),
  };
}

/** Saves or removes one favourite. Returns false when the course / teacher does not exist. */
export async function setFavourite(
  parentId: string,
  kind: FavouriteKind,
  id: string,
  favourite: boolean,
): Promise<boolean> {
  if (!favourite) {
    if (kind === "course") {
      await prisma.favouriteCourse.deleteMany({ where: { parentId, courseId: id } });
    } else {
      await prisma.favouriteTeacher.deleteMany({ where: { parentId, teacherId: id } });
    }

    return true;
  }

  // Only what a parent can actually see may be saved.
  if (kind === "course") {
    const course = await prisma.course.findFirst({ where: { id, status: "APPROVED" }, select: { id: true } });
    if (!course) return false;

    await prisma.favouriteCourse.createMany({ data: [{ parentId, courseId: id }], skipDuplicates: true });
  } else {
    const teacher = await prisma.teacher.findFirst({
      where: { id, approvalStatus: "APPROVED" },
      select: { id: true },
    });
    if (!teacher) return false;

    await prisma.favouriteTeacher.createMany({ data: [{ parentId, teacherId: id }], skipDuplicates: true });
  }

  return true;
}

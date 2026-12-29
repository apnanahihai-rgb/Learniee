import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/verifyAdmin";
import { formatPublicId } from "@/lib/publicId";

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const email = req.nextUrl.searchParams.get("email");
  const role = req.nextUrl.searchParams.get("role");
  if (!email || !role) {
    return NextResponse.json({ error: "email and role are required" }, { status: 400 });
  }

  if (role === "parent") {
    const parent = await prisma.parentProfile.findUnique({
      where: { email },
      include: { students: true },
    });
    if (!parent) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const { publicNo, students, ...rest } = parent;
    return NextResponse.json({
      user: {
        learnieeId: formatPublicId("parent", publicNo),
        ...rest,
        students: students.map(({ publicNo: childNo, ...student }) => ({
          learnieeId: formatPublicId("child", childNo),
          ...student,
        })),
      },
    });
  }

 if (role === "teacher") {
  const teacher = await prisma.teacher.findUnique({
    where: { email },
    include: {
      professionalInfo: true,
      files: true,
    },
  });

  if (!teacher) {
    return NextResponse.json(
      { error: "Not found" },
      { status: 404 }
    );
  }

  const { publicNo, ...rest } = teacher;
  return NextResponse.json({ user: { learnieeId: formatPublicId("teacher", publicNo), ...rest } });
}

  return NextResponse.json({ error: "Invalid role" }, { status: 400 });
}
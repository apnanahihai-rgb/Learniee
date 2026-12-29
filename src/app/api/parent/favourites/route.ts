import { NextResponse } from "next/server";

import { requireParentId } from "@/features/parent/server/auth";
import { getFavouriteIds, setFavourite } from "@/features/parent/server/favourites.service";

/** GET -> { courseIds, teacherIds } for the logged-in parent. */
export async function GET(req: Request) {
  try {
    const parent = await requireParentId(req);
    if ("error" in parent) return parent.error;

    return NextResponse.json(await getFavouriteIds(parent.parentId));
  } catch (error) {
    console.error("Parent favourites GET error:", error);
    return NextResponse.json({ error: "Failed to load your favourites." }, { status: 500 });
  }
}

/** POST { kind: "course" | "teacher", id, favourite: boolean } */
export async function POST(req: Request) {
  try {
    const parent = await requireParentId(req);
    if ("error" in parent) return parent.error;

    const body = await req.json().catch(() => null);
    const { kind, id, favourite } = body ?? {};

    if ((kind !== "course" && kind !== "teacher") || typeof id !== "string" || !id || typeof favourite !== "boolean") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    if (!(await setFavourite(parent.parentId, kind, id, favourite))) {
      return NextResponse.json({ error: "That is no longer available." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Parent favourites POST error:", error);
    return NextResponse.json({ error: "Failed to update your favourites." }, { status: 500 });
  }
}

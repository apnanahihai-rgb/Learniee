import "server-only";

import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/verifyAdmin";
import { actorFromTokenPayload } from "@/features/shared/server/activityLog.service";

import { NotificationAdminError, type AdminActor } from "./notificationAdmin.service";

/** Signature-verified Admin auth and error handling for the notification routes. */
export async function runNotificationAdminRoute(
  label: string,
  handler: (actor: AdminActor) => Promise<Response>,
): Promise<Response> {
  try {
    const admin = await requireAdmin();

    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { actorId, actorName, actorEmail } = actorFromTokenPayload({
      sub: admin.sub,
      email: typeof admin.email === "string" ? admin.email : undefined,
      given_name: typeof admin.given_name === "string" ? admin.given_name : undefined,
      family_name: typeof admin.family_name === "string" ? admin.family_name : undefined,
    });

    return await handler({ sub: actorId ?? admin.sub, name: actorName, email: actorEmail });
  } catch (error) {
    if (error instanceof NotificationAdminError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error(`${label}:`, error);

    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

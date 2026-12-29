import { NotificationType } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { isValidUnsubscribe } from "@/features/shared/server/unsubscribe";

/**
 * Public on purpose: opened from an email. The signed link is the permission.
 * GET only asks for confirmation (mail scanners open links); POST does it, and
 * is also what a mail app's one-click "Unsubscribe" button calls.
 */
function page(body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Learniee emails</title></head><body style="font-family:Arial,sans-serif;max-width:420px;margin:48px auto;padding:0 16px;">${body}</body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

function read(req: Request) {
  const params = new URL(req.url).searchParams;
  const role = params.get("r") ?? "";
  const id = params.get("u") ?? "";

  return isValidUnsubscribe(role, id, params.get("t") ?? "")
    ? { recipientId: id, recipientRole: role as "PARENT" | "TEACHER" }
    : null;
}

const invalid = () => page("<p>This unsubscribe link is not valid.</p>", 403);

export async function GET(req: Request) {
  if (!read(req)) return invalid();

  return page(
    '<p>Stop getting Learniee announcement emails? Payment receipts will still be sent.</p><form method="post"><button type="submit">Unsubscribe</button></form>',
  );
}

export async function POST(req: Request) {
  const owner = read(req);
  if (!owner) return invalid();

  try {
    const type = NotificationType.ANNOUNCEMENT;

    await prisma.notificationPreference.upsert({
      where: { recipientId_recipientRole_type: { ...owner, type } },
      create: { ...owner, type, email: false },
      update: { email: false },
    });

    return page("<p>You are unsubscribed. You can turn this back on in your account settings.</p>");
  } catch (error) {
    console.error("Unsubscribe error:", error);

    return page("<p>Something went wrong. Please try again.</p>", 500);
  }
}

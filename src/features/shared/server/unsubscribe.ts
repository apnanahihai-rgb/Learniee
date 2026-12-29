import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import type { NotificationRecipientRole } from "@prisma/client";

import { absoluteUrl } from "@/lib/siteUrl";

/** Signed "stop announcement emails" links, so no login is needed. */
function sign(role: string, id: string): string | null {
  const secret = process.env.OTP_SECRET;

  return secret
    ? createHmac("sha256", secret).update(`unsubscribe:${role}:${id}`).digest("base64url")
    : null;
}

export function unsubscribeUrl(role: NotificationRecipientRole, id: string): string | null {
  const token = sign(role, id);

  if (!token) return null;

  return absoluteUrl(`/api/unsubscribe?${new URLSearchParams({ r: role, u: id, t: token })}`);
}

export function isValidUnsubscribe(role: string, id: string, token: string): boolean {
  const expected = sign(role, id);

  if (!expected || (role !== "PARENT" && role !== "TEACHER")) return false;

  const a = Buffer.from(expected);
  const b = Buffer.from(token);

  return a.length === b.length && timingSafeEqual(a, b);
}

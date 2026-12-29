import "server-only";

import {
  ActivityAction,
  EnrollmentStatus,
  NotificationRecipientRole,
  NotificationType,
  TeacherApprovalStatus,
} from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { sendNotificationEmail } from "@/lib/ses";
import { unsubscribeUrl } from "@/features/shared/server/unsubscribe";
import {
  NOTIFICATION_CATALOG,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_TYPES,
  isNotificationType,
} from "@/features/shared/config/notificationCatalog";
import { BROADCAST_AUDIENCES, type BroadcastAudience } from "@/features/admin/config/broadcastAudiences";
import { logActivity } from "@/features/shared/server/activityLog.service";
import { loadTypeSwitches } from "@/features/shared/server/notificationSettings";

export class NotificationAdminError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export interface AdminActor {
  sub: string;
  name?: string | null;
  email?: string | null;
}

/* ------------------------------ Type switches ------------------------------ */

/** ANNOUNCEMENT has no switch: Admin decides per message when writing it. */
const SWITCHABLE: NotificationType[] = NOTIFICATION_TYPES.filter((type) => type !== NotificationType.ANNOUNCEMENT);

export async function listTypeSettings() {
  const switches = await loadTypeSwitches(SWITCHABLE);

  return NOTIFICATION_CATEGORIES.map(({ key, label }) => ({
    key,
    label,
    types: SWITCHABLE.filter((type) => NOTIFICATION_CATALOG[type].category === key).map((type) => ({
      type,
      label: NOTIFICATION_CATALOG[type].label,
      roles: NOTIFICATION_CATALOG[type].roles,
      ...switches.get(type)!,
    })),
  })).filter((category) => category.types.length > 0);
}

export async function setTypeSetting(input: Record<string, unknown>, actor: AdminActor) {
  const { type, inApp, email } = input;

  if (!isNotificationType(type) || !SWITCHABLE.includes(type)) {
    throw new NotificationAdminError("Unknown notification type.");
  }

  if (typeof inApp !== "boolean" || typeof email !== "boolean") {
    throw new NotificationAdminError("Send both switches as true or false.");
  }

  const data = { inAppEnabled: inApp, emailEnabled: email, updatedBySub: actor.sub };

  await prisma.notificationTypeSetting.upsert({
    where: { type },
    create: { type, ...data },
    update: data,
  });

  await logActivity({
    action: ActivityAction.NOTIFICATION_SETTINGS_CHANGED,
    actorRole: "ADMIN",
    actorId: actor.sub,
    actorName: actor.name,
    actorEmail: actor.email,
    description: `"${NOTIFICATION_CATALOG[type].label}" notifications: app ${inApp ? "on" : "off"}, email ${email ? "on" : "off"}.`,
    metadata: { type, inApp, email },
  });
}

/* -------------------------------- Broadcasts ------------------------------- */

interface Recipient {
  email: string;
  /** Set for Parents and Teachers only: staff have no bell and no preferences. */
  id?: string;
  role?: NotificationRecipientRole;
}

async function loadAudience(audience: BroadcastAudience): Promise<Recipient[]> {
  const select = { id: true, email: true } as const;
  const asParent = (rows: { id: string; email: string }[]) =>
    rows.map((row) => ({ ...row, role: NotificationRecipientRole.PARENT }));
  const asTeacher = (rows: { id: string; email: string }[]) =>
    rows.map((row) => ({ ...row, role: NotificationRecipientRole.TEACHER }));
  const active = { status: EnrollmentStatus.ACTIVE };

  switch (audience) {
    case "ALL_PARENTS":
      return asParent(await prisma.parentProfile.findMany({ select }));
    case "ACTIVE_PARENTS":
      return asParent(
        await prisma.parentProfile.findMany({ where: { enrollments: { some: active } }, select }),
      );
    case "INACTIVE_PARENTS":
      return asParent(
        await prisma.parentProfile.findMany({ where: { enrollments: { none: active } }, select }),
      );
    case "APPROVED_TEACHERS":
      return asTeacher(
        await prisma.teacher.findMany({
          where: { approvalStatus: TeacherApprovalStatus.APPROVED },
          select,
        }),
      );
    case "PENDING_TEACHERS":
      return asTeacher(
        await prisma.teacher.findMany({
          where: { approvalStatus: TeacherApprovalStatus.PENDING },
          select,
        }),
      );
    case "STAFF":
      return (await prisma.staffAccount.findMany({ select: { email: true } })).map((row) => ({
        email: row.email,
      }));
  }
}

export async function listBroadcasts() {
  const [audiences, broadcasts] = await Promise.all([
    Promise.all(
      BROADCAST_AUDIENCES.map(async (audience) => ({
        ...audience,
        count: (await loadAudience(audience.key)).length,
      })),
    ),
    prisma.emailBroadcast.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  const counts = await prisma.emailOutbox.groupBy({
    by: ["broadcastId", "status"],
    where: { broadcastId: { in: broadcasts.map((b) => b.id) } },
    _count: { _all: true },
  });
  const countOf = (id: string, status: string) =>
    counts.find((row) => row.broadcastId === id && row.status === status)?._count._all ?? 0;

  return {
    audiences,
    broadcasts: broadcasts.map((broadcast) => ({
      ...broadcast,
      sent: countOf(broadcast.id, "SENT"),
      failed: countOf(broadcast.id, "FAILED"),
    })),
  };
}

/** Sends the draft to the Admin's own inbox, right away. */
export async function sendTestBroadcast(input: Record<string, unknown>, actor: AdminActor) {
  const { subject, message } = readDraft(input);

  if (!actor.email) {
    throw new NotificationAdminError("Your Admin login has no email address.");
  }

  await sendNotificationEmail({ to: actor.email, subject: `[Test] ${subject}`, message });

  return { sentTo: actor.email };
}

function readDraft(input: Record<string, unknown>) {
  const subject = typeof input.subject === "string" ? input.subject.replace(/[\r\n]+/g, " ").trim() : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";

  if (!subject || subject.length > 150) {
    throw new NotificationAdminError("Enter a subject of up to 150 characters.");
  }
  if (!message || message.length > 5000) {
    throw new NotificationAdminError("Enter a message of up to 5,000 characters.");
  }

  return { subject, message };
}

export async function sendBroadcast(input: Record<string, unknown>, actor: AdminActor) {
  const { subject, message } = readDraft(input);
  const showInApp = input.showInApp === true;
  const chosen = Array.isArray(input.audiences) ? input.audiences : [];
  const audiences = BROADCAST_AUDIENCES.map((a) => a.key).filter((key) => chosen.includes(key));

  if (audiences.length === 0) {
    throw new NotificationAdminError("Choose at least one group.");
  }

  // Guards against a double click or a retried request emailing everyone twice.
  const duplicate = await prisma.emailBroadcast.findFirst({
    where: { subject, message, createdAt: { gt: new Date(Date.now() - 5 * 60_000) } },
    select: { id: true },
  });
  if (duplicate) {
    throw new NotificationAdminError("This message was sent a few minutes ago.", 409);
  }

  // One copy per email address, even when groups overlap.
  const everyone = new Map<string, Recipient>();
  for (const audience of audiences) {
    for (const recipient of await loadAudience(audience)) {
      everyone.set(recipient.email.toLowerCase(), recipient);
    }
  }
  const recipients = [...everyone.values()];

  const preferences = await prisma.notificationPreference.findMany({
    where: { type: NotificationType.ANNOUNCEMENT },
  });
  const own = new Map(preferences.map((p) => [`${p.recipientRole}:${p.recipientId}`, p]));
  const choiceOf = (r: Recipient) => own.get(`${r.role}:${r.id}`);

  const emailTo = recipients.filter((r) => choiceOf(r)?.email !== false);
  if (emailTo.length === 0) {
    throw new NotificationAdminError("Nobody in those groups can be emailed.");
  }

  await prisma.$transaction(async (tx) => {
    const broadcast = await tx.emailBroadcast.create({
      data: {
        subject,
        message,
        audiences,
        showInApp,
        recipientCount: emailTo.length,
        createdBySub: actor.sub,
        createdByName: actor.name ?? null,
      },
    });

    await tx.emailOutbox.createMany({
      data: emailTo.map((r) => ({
        toEmail: r.email,
        subject,
        body: message,
        broadcastId: broadcast.id,
        unsubscribeUrl: r.role && r.id ? unsubscribeUrl(r.role, r.id) : null,
      })),
    });

    if (showInApp) {
      await tx.notification.createMany({
        data: recipients.flatMap((r) =>
          r.id && r.role && choiceOf(r)?.inApp !== false
            ? [
                {
                  recipientId: r.id,
                  recipientRole: r.role,
                  type: NotificationType.ANNOUNCEMENT,
                  title: subject,
                  message,
                },
              ]
            : [],
        ),
      });
    }
  });

  await logActivity({
    action: ActivityAction.EMAIL_BROADCAST_SENT,
    actorRole: "ADMIN",
    actorId: actor.sub,
    actorName: actor.name,
    actorEmail: actor.email,
    description: `Emailed "${subject}" to ${emailTo.length} people.`,
    metadata: { audiences, showInApp, recipientCount: emailTo.length },
  });

  return { recipientCount: emailTo.length };
}

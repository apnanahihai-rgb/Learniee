import type { NotificationRecipientRole, NotificationType } from "@prisma/client";

/**
 * Every notification type: the group it is sorted under, its label, who
 * receives it, and whether it is emailed by default (payment alerts only).
 * Payment receipts are separate (invoice.service.ts) and always emailed.
 * Admin can change both switches at /admin/notifications.
 * Client-safe (type-only Prisma import). A new NotificationType must be added
 * here, or the build fails.
 */

export const NOTIFICATION_CATEGORIES = [
  { key: "classes", label: "Classes and scheduling" },
  { key: "enrollment", label: "Enrollment" },
  { key: "payments", label: "Payments and payouts" },
  { key: "messages", label: "Messages" },
  { key: "learning", label: "Homework and learning" },
  { key: "courses", label: "Courses and teaching" },
  { key: "community", label: "Communities" },
  { key: "account", label: "Account and support" },
  { key: "announcements", label: "Announcements" },
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]["key"];

export interface NotificationTypeInfo {
  category: NotificationCategory;
  label: string;
  roles: NotificationRecipientRole[];
  emailByDefault: boolean;
}

function info(
  category: NotificationCategory,
  label: string,
  roles: NotificationRecipientRole[],
  emailByDefault = false,
): NotificationTypeInfo {
  return { category, label, roles, emailByDefault };
}

export const NOTIFICATION_CATALOG: Record<NotificationType, NotificationTypeInfo> = {
  CLASS_SESSION_REMINDER: info("classes", "Class reminder", ["PARENT", "TEACHER"]),
  CLASS_SESSION_COMPLETED: info("classes", "Class completed", ["PARENT"]),
  DEMO_BOOKED: info("classes", "Demo booked", ["PARENT", "TEACHER"]),
  DEMO_CANCELLED: info("classes", "Demo cancelled", ["PARENT"]),
  DEMO_REMINDER: info("classes", "Demo reminder", ["PARENT", "TEACHER"]),
  DEMO_SURVEY_PROMPT: info("classes", "Demo feedback request", ["PARENT"]),
  DEMO_SURVEY_NUDGE: info("classes", "Demo feedback follow-up", ["PARENT"]),
  RESCHEDULE_PROPOSED: info("classes", "Reschedule requested", ["PARENT", "TEACHER"]),
  RESCHEDULE_APPROVED: info("classes", "Reschedule approved", ["PARENT", "TEACHER"]),
  RESCHEDULE_REJECTED: info("classes", "Reschedule rejected", ["PARENT", "TEACHER"]),
  LEAVE_REQUEST_SUBMITTED: info("classes", "Leave request submitted", ["ADMIN"]),
  LEAVE_REQUEST_APPROVED: info("classes", "Leave approved", ["PARENT", "TEACHER"]),
  LEAVE_REQUEST_REJECTED: info("classes", "Leave rejected", ["PARENT", "TEACHER"]),
  SESSION_MAKEUP_SCHEDULED: info("classes", "Make-up class scheduled", ["PARENT", "TEACHER"]),
  SESSION_TEACHER_NO_SHOW: info("classes", "Teacher missed a class", ["PARENT", "TEACHER", "ADMIN"]),
  SESSION_STUDENT_NO_SHOW: info("classes", "Student missed a class", ["PARENT", "TEACHER"]),
  SESSION_MOVED_FOR_LEAVE: info("classes", "Class moved because of leave", ["PARENT", "TEACHER", "ADMIN"]),
  SESSION_NEW_DATE_PICKED: info("classes", "New class date picked", ["TEACHER"]),
  TEACHER_STRIKE_RECORDED: info("classes", "Teacher strike recorded", ["TEACHER", "ADMIN"]),
  PARENT_STRIKE_RECORDED: info("classes", "Missed-class strike recorded", ["PARENT"]),
  SESSION_OUTCOME_REPORTED: info("classes", "Class problem reported", ["ADMIN"]),
  SESSION_OUTCOME_DECIDED: info("classes", "Class review decision", ["PARENT", "TEACHER"]),
  SESSION_NEEDS_REVIEW: info("classes", "Class needs review", ["ADMIN"]),
  GROUP_WAITLIST_SEAT_OFFERED: info("classes", "Group class seat offered", ["PARENT"]),
  GROUP_WAITLIST_OFFER_EXPIRED: info("classes", "Seat offer expired", ["PARENT"]),
  GROUP_CONTINUE_PROMPT: info("classes", "Continue this group?", ["TEACHER"]),
  GROUP_CONTINUE_REMINDER: info("classes", "Continue-group reminder", ["TEACHER"]),
  GROUP_CLOSING: info("classes", "Group class closing", ["PARENT"]),
  ENROLLMENT_CREATED: info("enrollment", "New enrollment", ["PARENT", "TEACHER"]),
  ENROLLMENT_TEACHER_APPROVED: info("enrollment", "Teacher approved enrollment", ["PARENT", "ADMIN"]),
  ENROLLMENT_REVISION_PROPOSED: info("enrollment", "Change proposed", ["PARENT"]),
  ENROLLMENT_REVISION_CONFIRMED: info("enrollment", "Change accepted", ["TEACHER", "ADMIN"]),
  ENROLLMENT_REVISION_DECLINED: info("enrollment", "Change declined", ["TEACHER"]),
  ENROLLMENT_CHANGE_DISCUSSION: info("enrollment", "Change being discussed", ["PARENT"]),
  ENROLLMENT_CHANGE_EXPIRED: info("enrollment", "Change request expired", ["PARENT", "TEACHER"]),
  ENROLLMENT_REJECTED: info("enrollment", "Enrollment rejected", ["PARENT", "TEACHER"]),
  ENROLLMENT_ACTIVATED: info("enrollment", "Enrollment activated", ["PARENT", "TEACHER"]),
  ENROLLMENT_LAPSED: info("enrollment", "Enrollment lapsed", ["PARENT", "TEACHER", "ADMIN"]),
  ENROLLMENT_COMPLETED: info("enrollment", "Enrollment completed", ["PARENT", "TEACHER"]),
  CYCLE_RENEWED: info("enrollment", "Enrollment renewed", ["PARENT", "TEACHER"]),
  CYCLE_ENDED: info("enrollment", "Class cycle ended", ["PARENT"]),
  RENEWAL_REMINDER: info("enrollment", "Renewal reminder", ["PARENT"]),
  GROUP_RENEWAL_OPEN: info("enrollment", "Group renewal open", ["PARENT"]),
  PAYMENT_DUE_REMINDER: info("payments", "Payment due soon", ["PARENT"], true),
  WALLET_CREDITED: info("payments", "Wallet credited", ["PARENT"]),
  REFUND_REQUEST_SUBMITTED: info("payments", "Refund requested", ["ADMIN"]),
  REFUND_REQUEST_DECIDED: info("payments", "Refund decision", ["PARENT"], true),
  CYCLE_PAYOUT_READY: info("payments", "Payout ready", ["TEACHER"]),
  PAYOUT_ON_HOLD: info("payments", "Payout on hold", ["TEACHER", "ADMIN"]),
  PAYOUT_REJECTED: info("payments", "Payout rejected", ["TEACHER", "ADMIN"]),
  PAYOUT_PAID: info("payments", "Payout paid", ["TEACHER"], true),
  BANK_ACCOUNT_SUBMITTED: info("payments", "Bank account submitted", ["ADMIN"]),
  BANK_ACCOUNT_APPROVED: info("payments", "Bank account approved", ["TEACHER"]),
  BANK_ACCOUNT_REJECTED: info("payments", "Bank account rejected", ["TEACHER"]),
  CHAT_MESSAGE: info("messages", "New chat message", ["PARENT", "TEACHER"]),
  CHAT_PHONE_NUMBER_FLAGGED: info("messages", "Chat message flagged", ["ADMIN"]),
  CHAT_MESSAGE_REPORTED: info("messages", "Chat message reported", ["ADMIN"]),
  HOMEWORK_ASSIGNED: info("learning", "Homework assigned", ["PARENT"]),
  HOMEWORK_SUBMITTED: info("learning", "Homework submitted", ["TEACHER"]),
  HOMEWORK_GRADED: info("learning", "Homework reviewed", ["PARENT"]),
  RESOURCE_SHARED: info("learning", "Resource shared", ["PARENT"]),
  CERTIFICATE_ISSUED: info("learning", "Certificate issued", ["PARENT"]),
  BLOG_SUBMITTED: info("learning", "Blog submitted", ["ADMIN"]),
  BLOG_PUBLISHED: info("learning", "Blog published", ["TEACHER"]),
  BLOG_REJECTED: info("learning", "Blog rejected", ["TEACHER"]),
  COURSE_APPROVED: info("courses", "Course approved", ["TEACHER"]),
  COURSE_REJECTED: info("courses", "Course rejected", ["TEACHER"]),
  COURSE_PUBLISHED_MATCH: info("courses", "New matching course", ["PARENT"]),
  CLASS_REQUEST_SUBMITTED: info("courses", "Class request submitted", ["ADMIN"]),
  CLASS_REQUEST_REVIEWED: info("courses", "Class request reviewed", ["PARENT"]),
  CLASS_REQUEST_VACANCY: info("courses", "New vacancy", ["TEACHER"]),
  CLASS_REQUEST_ACCEPTED: info("courses", "Class request accepted", ["PARENT", "ADMIN"]),
  REVIEW_SUBMITTED: info("courses", "New review", ["TEACHER"]),
  COMMUNITY_FILE_ADDED: info("community", "New community file", ["PARENT"]),
  COMMUNITY_POLL_CREATED: info("community", "New community poll", ["PARENT"]),
  ACCOUNT_CREDENTIALS_UPDATED: info("account", "Account security update", ["PARENT", "TEACHER"]),
  TEACHER_APPROVED: info("account", "Teacher application approved", ["TEACHER"]),
  TEACHER_REJECTED: info("account", "Teacher application rejected", ["TEACHER"]),
  TEACHER_INTERVIEW_SCHEDULED: info("account", "Interview scheduled", ["TEACHER"]),
  TEACHER_APPEALED: info("account", "Teacher appeal", ["ADMIN"]),
  COMPLAINT_SUBMITTED: info("account", "Complaint submitted", ["ADMIN"]),
  COMPLAINT_RESOLVED: info("account", "Complaint resolved", ["PARENT", "TEACHER"]),
  GENERIC: info("account", "Other updates", ["PARENT", "TEACHER", "ADMIN"]),
  ANNOUNCEMENT: info("announcements", "Announcements from Learniee", ["PARENT", "TEACHER"], true),
};

export const NOTIFICATION_TYPES = Object.keys(NOTIFICATION_CATALOG) as NotificationType[];

/** Always delivered whatever the user chose (Admin's switches still apply). */
export const MANDATORY_TYPES: NotificationType[] = ["ACCOUNT_CREDENTIALS_UPDATED"];

export function isNotificationType(value: unknown): value is NotificationType {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(NOTIFICATION_CATALOG, value);
}

export function isNotificationCategory(value: unknown): value is NotificationCategory {
  return NOTIFICATION_CATEGORIES.some((category) => category.key === value);
}

export function typesInCategory(category: NotificationCategory): NotificationType[] {
  return NOTIFICATION_TYPES.filter((type) => NOTIFICATION_CATALOG[type].category === category);
}

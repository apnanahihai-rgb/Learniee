/** The groups Admin can email. Client-safe. */
export const BROADCAST_AUDIENCES = [
  { key: "ALL_PARENTS", label: "All parents" },
  { key: "ACTIVE_PARENTS", label: "Parents with an active enrollment" },
  { key: "INACTIVE_PARENTS", label: "Parents without an active enrollment" },
  { key: "APPROVED_TEACHERS", label: "Approved teachers" },
  { key: "PENDING_TEACHERS", label: "Teachers waiting for approval" },
  { key: "STAFF", label: "Staff (HR, Accounts, IT)" },
] as const;

export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number]["key"];

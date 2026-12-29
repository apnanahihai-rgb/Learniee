export const AUDIENCE_OPTIONS = [
  { value: "TEACHER", label: "Teachers" },
  { value: "STAFF", label: "Staff (HR, IT, Accounts)" },
  { value: "PARENT", label: "Parents" },
] as const;

export type Audience = (typeof AUDIENCE_OPTIONS)[number]["value"];

export const DEFAULT_AUDIENCES: Audience[] = ["TEACHER", "STAFF"];

export interface CompanyDocumentItem {
  id: string;
  title: string;
  description: string | null;
  fileName: string;
  sizeBytes: number | null;
  createdAt: string;
  /** Sent to Admin only. */
  audiences?: Audience[];
}

const PREFIX = { parent: "PAR", child: "CHD", teacher: "TCH", tuition: "TUI" } as const;

export type PublicIdKind = keyof typeof PREFIX;

/** 7 -> "TCH-000007". Empty string when the number is not available. */
export function formatPublicId(kind: PublicIdKind, publicNo: number | null | undefined): string {
  if (publicNo == null) return "";

  return `${PREFIX[kind]}-${String(publicNo).padStart(6, "0")}`;
}

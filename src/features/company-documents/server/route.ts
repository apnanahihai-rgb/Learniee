import "server-only";

import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireVerifiedCognitoAuth } from "@/lib/verifiedCognitoAuth";

import type { Audience } from "../types";
import { CompanyDocumentError } from "./companyDocument.service";

const STAFF_ROLES = ["hr", "it", "accounts"];

/** Who is asking, from the verified token. `audience` null = Admin. */
export async function requireDocumentViewer(
  req: Request,
): Promise<{ audience: Audience | null } | { error: NextResponse }> {
  const auth = await requireVerifiedCognitoAuth(req, ["admin", "teacher", "parent", ...STAFF_ROLES]);
  if ("error" in auth) return { error: auth.error };

  const role = String(auth.payload["custom:role"]);

  if (role === "admin") return { audience: null };
  if (role === "parent") return { audience: "PARENT" };
  if (STAFF_ROLES.includes(role)) return { audience: "STAFF" };

  const teacher = await prisma.teacher.findUnique({
    where: { cognitoId: auth.payload.sub },
    select: { approvalStatus: true },
  });

  if (teacher?.approvalStatus !== "APPROVED") {
    return { error: NextResponse.json({ error: "Your teacher account is not approved." }, { status: 403 }) };
  }

  return { audience: "TEACHER" };
}

export function companyDocumentErrorResponse(error: unknown, label: string, fallback: string) {
  if (error instanceof CompanyDocumentError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  console.error(`${label}:`, error);

  return NextResponse.json({ error: fallback }, { status: 500 });
}

import { NextResponse } from "next/server";

import { requireVerifiedAdminAuth } from "@/lib/verifiedAdminAuth";
import {
  deleteCompanyDocument,
  setCompanyDocumentAudiences,
} from "@/features/company-documents/server/companyDocument.service";
import { companyDocumentErrorResponse } from "@/features/company-documents/server/route";

type Context = { params: Promise<{ documentId: string }> };

/** PATCH { audiences } - change who can see the paper. */
export async function PATCH(req: Request, { params }: Context) {
  try {
    const auth = await requireVerifiedAdminAuth(req);
    if ("error" in auth) return auth.error;

    const body = await req.json().catch(() => null);
    await setCompanyDocumentAudiences((await params).documentId, body?.audiences);

    return NextResponse.json({ success: true });
  } catch (error) {
    return companyDocumentErrorResponse(error, "Company paper PATCH error", "Failed to save.");
  }
}

export async function DELETE(req: Request, { params }: Context) {
  try {
    const auth = await requireVerifiedAdminAuth(req);
    if ("error" in auth) return auth.error;

    await deleteCompanyDocument((await params).documentId);

    return NextResponse.json({ success: true });
  } catch (error) {
    return companyDocumentErrorResponse(error, "Company paper DELETE error", "Failed to delete the paper.");
  }
}

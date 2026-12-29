import { NextResponse } from "next/server";

import { requireVerifiedAdminAuth } from "@/lib/verifiedAdminAuth";
import { addCompanyDocument } from "@/features/company-documents/server/companyDocument.service";
import { companyDocumentErrorResponse } from "@/features/company-documents/server/route";

/** POST { title, description?, fileKey, fileName, contentType, sizeBytes, audiences } */
export async function POST(req: Request) {
  try {
    const auth = await requireVerifiedAdminAuth(req);
    if ("error" in auth) return auth.error;

    const body = await req.json().catch(() => null);
    await addCompanyDocument(body ?? {}, auth.payload.sub);

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    return companyDocumentErrorResponse(error, "Company paper POST error", "Failed to add the paper.");
  }
}

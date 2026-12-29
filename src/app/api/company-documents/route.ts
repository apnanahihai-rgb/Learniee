import { NextResponse } from "next/server";

import { listCompanyDocuments } from "@/features/company-documents/server/companyDocument.service";
import { companyDocumentErrorResponse, requireDocumentViewer } from "@/features/company-documents/server/route";

/** GET -> the company papers the logged-in role may see. */
export async function GET(req: Request) {
  try {
    const viewer = await requireDocumentViewer(req);
    if ("error" in viewer) return viewer.error;

    return NextResponse.json({ documents: await listCompanyDocuments(viewer.audience) });
  } catch (error) {
    return companyDocumentErrorResponse(error, "Company papers GET error", "Failed to load company papers.");
  }
}

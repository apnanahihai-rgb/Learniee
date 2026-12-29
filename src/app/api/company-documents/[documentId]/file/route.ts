import { NextResponse } from "next/server";

import { getCompanyDocumentLink } from "@/features/company-documents/server/companyDocument.service";
import { companyDocumentErrorResponse, requireDocumentViewer } from "@/features/company-documents/server/route";

/** GET ?download=1 (omit to open). Re-checks access, then redirects to a short-lived S3 link. */
export async function GET(req: Request, { params }: { params: Promise<{ documentId: string }> }) {
  try {
    const viewer = await requireDocumentViewer(req);
    if ("error" in viewer) return viewer.error;

    const { documentId } = await params;
    const download = new URL(req.url).searchParams.get("download") === "1";
    const response = NextResponse.redirect(
      await getCompanyDocumentLink(documentId, viewer.audience, download),
      302,
    );
    response.headers.set("Cache-Control", "private, no-store");

    return response;
  } catch (error) {
    return companyDocumentErrorResponse(error, "Company paper file error", "Failed to open the file.");
  }
}

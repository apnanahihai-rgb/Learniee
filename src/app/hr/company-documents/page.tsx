import { redirect } from "next/navigation";

import { requireHr } from "@/lib/verifyAdmin";
import CompanyDocumentsList from "@/features/company-documents/components/CompanyDocumentsList";

export default async function HRCompanyDocumentsPage() {
  if (!(await requireHr())) {
    redirect("/login");
  }

  return <CompanyDocumentsList />;
}

import { redirect } from "next/navigation";

import { requireIt } from "@/lib/verifyAdmin";
import CompanyDocumentsList from "@/features/company-documents/components/CompanyDocumentsList";

export default async function ITCompanyDocumentsPage() {
  if (!(await requireIt())) {
    redirect("/login");
  }

  return <CompanyDocumentsList />;
}

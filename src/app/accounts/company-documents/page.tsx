import { redirect } from "next/navigation";

import { requireAdminOrAccounts } from "@/lib/verifyAdmin";
import { AccountsPage, AccountsPageHeader } from "@/features/accounts/components/ui/accountsUi";
import CompanyDocumentsList from "@/features/company-documents/components/CompanyDocumentsList";

export default async function AccountsCompanyDocumentsPage() {
  if (!(await requireAdminOrAccounts())) {
    redirect("/login");
  }

  return (
    <AccountsPage>
      <AccountsPageHeader
        crumbs={[{ label: "Accounts", href: "/accounts" }, { label: "Company papers" }]}
        title="Company papers"
        description="Documents the Admin has shared with staff."
      />
      <CompanyDocumentsList showHeading={false} />
    </AccountsPage>
  );
}

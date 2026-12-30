import { redirect } from "next/navigation";

import { requireAdminOrAccounts } from "@/lib/verifyAdmin";
import {
  getOngoingCycleRows,
  getTuitionLedgerRows,
  getAccountsSummary,
} from "@/features/accounts/server/export.service";
import AccountsOverview from "@/features/accounts/components/AccountsOverview";
import { AccountsPage, AccountsPageHeader } from "@/features/accounts/components/ui/accountsUi";

export default async function AccountsDashboardPage() {
  const auth = await requireAdminOrAccounts();
  if (!auth) {
    redirect("/login");
  }

  const [ongoingCycleRows, ledgerRows] = await Promise.all([
    getOngoingCycleRows(),
    getTuitionLedgerRows(),
  ]);
  const summary = await getAccountsSummary(ledgerRows);

  return (
    <AccountsPage>
      <AccountsPageHeader
        crumbs={[{ label: "Accounts" }, { label: "Overview" }]}
        title="Accounts dashboard"
        description="Revenue, expense and profit for all time, with an Excel export."
      />
      <AccountsOverview summary={summary} ongoingCycleRows={ongoingCycleRows} />
    </AccountsPage>
  );
}

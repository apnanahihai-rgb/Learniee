import { redirect } from "next/navigation";

import { requireAdminOrAccounts } from "@/lib/verifyAdmin";
import { getDemoBookingRows, getDemoRevenueFigures } from "@/features/accounts/server/export.service";
import DemoBookingsPanel from "@/features/accounts/components/DemoBookingsPanel";
import { AccountsPage, AccountsPageHeader } from "@/features/accounts/components/ui/accountsUi";

export default async function AccountsDemoBookingsPage() {
  const auth = await requireAdminOrAccounts();
  if (!auth) {
    redirect("/login");
  }

  const [rows, figures] = await Promise.all([getDemoBookingRows(), getDemoRevenueFigures()]);

  return (
    <AccountsPage>
      <AccountsPageHeader
        crumbs={[{ label: "Accounts", href: "/accounts" }, { label: "Demo Bookings" }]}
        title="Demo bookings"
        description="Paid demo classes, coupon packs and their Razorpay references."
      />
      <DemoBookingsPanel rows={rows} figures={figures} />
    </AccountsPage>
  );
}

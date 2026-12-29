import { redirect } from "next/navigation";

import { requireHr } from "@/lib/verifyAdmin";
import StaffDashboardShell from "@/features/shared/components/layout/StaffDashboardShell";

export default async function HrDashboardPage() {
  const auth = await requireHr();
  if (!auth) {
    redirect("/login");
  }

  const welcomeName =
    [auth.given_name, auth.family_name].filter(Boolean).join(" ").trim() ||
    (typeof auth.email === "string" ? auth.email : "there");

  return (
    <StaffDashboardShell
      heading="HR Dashboard"
      subheading="Complaints sent to HR are handled here."
      welcomeName={welcomeName}
      cards={[
        {
          title: "Complaints",
          description: "Complaints parents and teachers addressed to HR.",
          href: "/hr/complaints",
        },
      ]}
    />
  );
}

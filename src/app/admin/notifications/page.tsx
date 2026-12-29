"use client";

import { useState } from "react";

import BroadcastPanel from "@/features/admin/components/notifications/BroadcastPanel";
import TypeSwitchesPanel from "@/features/admin/components/notifications/TypeSwitchesPanel";
import { AdminHead, AdminPillTabs, AdminStack } from "@/features/admin/components/ui/design";

type View = "types" | "email";

export default function AdminNotificationsPage() {
  const [view, setView] = useState<View>("types");

  return (
    <AdminStack>
      <AdminHead
        crumbs={[{ label: "Overview", href: "/admin" }, { label: "System" }]}
        title="Notifications & email"
        description="Switch each notification type on or off, or write to a group of users."
      />

      <AdminPillTabs
        label="Section"
        value={view}
        onChange={setView}
        tabs={[
          { value: "types", label: "Types" },
          { value: "email", label: "Email groups" },
        ]}
      />

      {view === "types" ? <TypeSwitchesPanel /> : <BroadcastPanel />}
    </AdminStack>
  );
}

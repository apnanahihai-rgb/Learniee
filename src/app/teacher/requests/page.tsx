"use client";

import { Suspense } from "react";

import PdHubTabs from "@/features/parent/components/PdHubTabs";
import EnrollmentRequestsTab from "@/features/teacher/components/requests/EnrollmentRequestsTab";

/**
 * Enrollment requests. Reschedule requests moved to /teacher/reschedule and
 * demos to /teacher/demo; the old `?tab=` links are sent there.
 */
export default function TeacherRequestsHubPage() {
  return (
    <Suspense fallback={null}>
      <PdHubTabs
        title="Enrollment requests"
        subtitle="New enrollments waiting for your answer."
        defaultTab="enrollments"
        asPages
        redirectTabs={{ reschedules: "/teacher/reschedule?tab=reschedule", demos: "/teacher/demo" }}
        tabs={[
          { key: "enrollments", label: "Enrollment requests", content: <EnrollmentRequestsTab /> },
        ]}
      />
    </Suspense>
  );
}

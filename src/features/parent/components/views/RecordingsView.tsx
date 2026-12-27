"use client";

import { useState } from "react";
import { ChevronDown, Folder, FolderOpen } from "lucide-react";

import RecordingsPanel from "@/features/parent/components/recordings/RecordingsPanel";
import { GridSkeleton, PdEmpty } from "@/features/parent/components/courses/pdUi";
import type { ParentEnrollment } from "@/features/parent/hooks/useEnrollments";
import { usesClassView } from "@/features/parent/utils/classView";
import ErrorBanner from "@/features/shared/components/ErrorBanner";

/** My Classes > Recordings: one folder per class (individual and group). */
export default function RecordingsView({
  enrollments,
  loading,
  error,
}: {
  enrollments: ParentEnrollment[];
  loading: boolean;
  error: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const classes = enrollments.filter(usesClassView);

  return (
    <div className="mt-[22px] max-w-[820px] space-y-3">
      {error && <ErrorBanner spacing={false}>{error}</ErrorBanner>}

      {loading ? (
        <GridSkeleton count={3} height={64} />
      ) : classes.length === 0 ? (
        <div className="rounded-2xl border border-pd-line bg-white">
          <PdEmpty
            icon={Folder}
            title="No class folders yet"
            text="A folder appears here for each class once it is active."
          />
        </div>
      ) : (
        classes.map((e) => {
          const open = openId === e.id;
          const Icon = open ? FolderOpen : Folder;

          return (
            <section key={e.id}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : e.id)}
                className="flex w-full items-center gap-3 rounded-2xl border border-pd-line bg-white p-4 text-left"
              >
                <Icon size={22} className="shrink-0 text-pd-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block font-heading font-semibold text-pd-ink">
                    {e.course.courseTitle || e.subject || e.course.subject || "Class"}
                  </span>
                  <span className="block text-xs text-pd-ink3">
                    {e.student.visibleName || e.student.firstName} with{" "}
                    {e.teacher.visibleName || e.teacher.firstName}
                  </span>
                </span>
                <ChevronDown size={18} className={`shrink-0 text-pd-ink3 ${open ? "rotate-180" : ""}`} />
              </button>

              {open && (
                <div className="mt-2 pl-4">
                  <RecordingsPanel enrollmentId={e.id} />
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}

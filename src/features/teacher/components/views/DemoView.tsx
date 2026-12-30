"use client";

import { useState } from "react";
import { Video } from "lucide-react";

import { PdEmpty } from "@/features/parent/components/courses/pdUi";
import PdSegmented from "@/features/parent/components/PdSegmented";
import DemoJoinButton, {
  liveDemoJoinState,
  useServerClock,
} from "@/features/shared/components/DemoJoinButton";
import { canCancelDemo } from "@/features/shared/utils/demoWindow";
import DemoCancelButton from "@/features/teacher/components/demos/DemoCancelButton";
import { TD_CARD, TD_ROW } from "@/features/teacher/components/my-classes/TeacherUi";
import {
  useTeacherDemoBookings,
  type TeacherDemoBookingListItem,
} from "@/features/teacher/hooks/useDemoBookings";
import { whenFromInstant } from "@/features/teacher/utils/requestTime";
import { RequestsError, RequestsSkeleton } from "../requests/RequestsUi";
import { DEMO_POLICY } from "@/lib/platformConfig";

type DemoTab = "upcoming" | "past" | "cancelled";

const startMs = (b: TeacherDemoBookingListItem) =>
  new Date(b.scheduledAt ?? b.createdAt).getTime();

const EMPTY: Record<DemoTab, string> = {
  upcoming: "Demos booked by parents on your courses appear here.",
  past: "Demos that are over appear here.",
  cancelled: "Demos you cancel appear here.",
};

function DemoRow({
  b,
  meetEnabled,
  skewMs,
  nowMs,
  upcoming,
  onCancelled,
}: {
  b: TeacherDemoBookingListItem;
  meetEnabled: boolean;
  skewMs: number;
  nowMs: number;
  upcoming: boolean;
  onCancelled: () => void;
}) {
  const child = b.student.visibleName || b.student.firstName;
  const open = liveDemoJoinState(b.joinWindow, nowMs) === "OPEN";

  return (
    <div className={`${TD_ROW} flex-wrap`}>
      <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-pd-b50 text-pd-brand">
        <Video size={18} />
      </span>
      <div className="min-w-0 flex-[1_1_200px]">
        <b className="block truncate text-sm font-semibold text-pd-ink">
          {b.course.courseTitle || "Demo session"}
        </b>
        <small className="block text-[13px] text-pd-ink3">
          for {child}
          {b.subject ? ` · ${b.subject}` : ""} · {b.scheduledAt ? whenFromInstant(b.scheduledAt) : "Time not set"}
        </small>
        {b.status === "CANCELLED" && b.cancelReason && (
          <small className="block text-[13px] text-pd-ink3">Reason: {b.cancelReason}</small>
        )}
        {upcoming && !canCancelDemo(b.scheduledAt, nowMs) && (
          <small className="block text-xs text-pd-ink3">
            Can’t be cancelled within {DEMO_POLICY.cancelNoticeHours} hours of the start.
          </small>
        )}
      </div>
      {upcoming && (
        <>
          <DemoCancelButton
            bookingId={b.id}
            scheduledAt={b.scheduledAt}
            skewMs={skewMs}
            onCancelled={onCancelled}
          />
          <DemoJoinButton
            role="teacher"
            variant="pd"
            bookingId={b.id}
            status={b.status}
            joinWindow={b.joinWindow}
            meetEnabled={meetEnabled}
            skewMs={skewMs}
            copyText={child}
            countdownText={open ? "Open" : undefined}
          />
        </>
      )}
    </div>
  );
}

/** `/teacher/demo`: every demo booked with this teacher — upcoming, past and cancelled. */
export default function DemoView() {
  const { bookings, loading, error, reload, meetEnabled, skewMs } = useTeacherDemoBookings();
  const nowMs = useServerClock(skewMs);
  const [tab, setTab] = useState<DemoTab>("upcoming");

  const tabOf = (b: TeacherDemoBookingListItem): DemoTab => {
    if (b.status === "CANCELLED") return "cancelled";

    const live = liveDemoJoinState(b.joinWindow, nowMs) === "OPEN";

    return b.status === "CONFIRMED" && !!b.scheduledAt && (startMs(b) >= nowMs || live)
      ? "upcoming"
      : "past";
  };

  const count = (t: DemoTab) => bookings.filter((b) => tabOf(b) === t).length;
  const list = bookings
    .filter((b) => tabOf(b) === tab)
    .sort((a, b) => (tab === "upcoming" ? startMs(a) - startMs(b) : startMs(b) - startMs(a)));

  return (
    <div className="mx-auto max-w-[1160px] px-4 pb-12 pt-6 sm:px-6 sm:pt-8">
      <h1 className="font-heading text-[26px] font-semibold leading-[1.15] text-pd-ink sm:text-[32px]">
        Demos
      </h1>
      <p className="mb-5 text-sm text-pd-ink3">Trial classes parents have booked with you.</p>

      {loading && bookings.length === 0 ? (
        <RequestsSkeleton rows={3} height={72} />
      ) : error && bookings.length === 0 ? (
        <RequestsError message={error} onRetry={reload} />
      ) : (
        <>
          <PdSegmented<DemoTab>
            label="Demo status"
            value={tab}
            onChange={setTab}
            options={[
              { value: "upcoming", label: "Upcoming", count: count("upcoming") },
              { value: "past", label: "Past", count: count("past") },
              { value: "cancelled", label: "Cancelled", count: count("cancelled") },
            ]}
          />

          <div className="mt-4">
            {list.length === 0 ? (
              <div className="rounded-2xl border border-pd-line bg-white">
                <PdEmpty icon={Video} title="No demos here" text={EMPTY[tab]} />
              </div>
            ) : (
              <div className={TD_CARD}>
                {list.map((b) => (
                  <DemoRow
                    key={b.id}
                    b={b}
                    meetEnabled={meetEnabled}
                    skewMs={skewMs}
                    nowMs={nowMs}
                    upcoming={tab === "upcoming"}
                    onCancelled={reload}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

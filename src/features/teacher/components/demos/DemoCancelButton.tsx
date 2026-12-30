"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Modal } from "@/components/ui/modal";
import { PD_BTN_DNG, PD_BTN_DTXT_SM, PD_BTN_SEC } from "@/features/parent/components/courses/pdUi";
import { useServerClock } from "@/features/shared/components/DemoJoinButton";
import { canCancelDemo } from "@/features/shared/utils/demoWindow";
import { TD_TEXTAREA } from "@/features/teacher/components/my-classes/TeacherUi";

interface Props {
  bookingId: string;
  scheduledAt: Date | string | null;
  /** Server time minus device time (ms). */
  skewMs: number;
  onCancelled: () => void;
  className?: string;
}

/** Cancel button + reason dialog. Hidden once the demo is under 4 hours away. */
export default function DemoCancelButton({ bookingId, scheduledAt, skewMs, onCancelled, className = "" }: Props) {
  const nowMs = useServerClock(skewMs);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!canCancelDemo(scheduledAt, nowMs)) return null;

  const close = () => {
    if (busy) return;
    setOpen(false);
    setError("");
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const res = await fetch(`/api/teacher/demo-bookings/${bookingId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) throw new Error(data.fieldErrors?.reason || data.error || "Failed to cancel the demo.");

      setOpen(false);
      onCancelled();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel the demo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${PD_BTN_DTXT_SM} shrink-0 ${className}`}>
        Cancel
      </button>

      {open && (
        <Modal onClose={close} label="Cancel demo" panelClassName="max-w-md rounded-2xl bg-white p-5 text-pd-ink">
          <form onSubmit={submit} className="flex flex-col gap-3">
            <h2 className="font-heading text-lg font-semibold">Cancel this demo?</h2>
            <p className="text-sm text-pd-ink3">
              The parent will see your reason and get their demo coupon back. This can’t be undone.
            </p>
            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              Reason
              <textarea
                required
                minLength={5}
                maxLength={300}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={TD_TEXTAREA}
              />
            </label>
            {error && <p role="alert" className="text-sm text-pd-red">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={close} disabled={busy} className={PD_BTN_SEC}>
                Keep demo
              </button>
              <button type="submit" disabled={busy || reason.trim().length < 5} className={PD_BTN_DNG}>
                {busy && <Loader2 size={16} className="animate-spin" />}
                Cancel demo
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

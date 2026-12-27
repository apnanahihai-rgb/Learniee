"use client";

import { useState } from "react";
import { PlayCircle, X } from "lucide-react";

import { useParentRecordings } from "@/features/parent/hooks/useRecordings";
import ErrorBanner from "@/features/shared/components/ErrorBanner";
import { PLATFORM_TIMEZONE } from "@/lib/platformConfig";

function format(value: string, withTime = false) {
  return new Date(value).toLocaleString("en-IN", {
    timeZone: PLATFORM_TIMEZONE,
    day: "numeric",
    month: "short",
    ...(withTime ? { weekday: "short", hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** One class's recording folder: watch here, no download. */
export default function RecordingsPanel({ enrollmentId }: { enrollmentId: string }) {
  const { recordings, loading, error } = useParentRecordings(enrollmentId);
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [playError, setPlayError] = useState("");

  async function watch(id: string) {
    try {
      setOpeningId(id);
      setPlayError("");

      const res = await fetch(`/api/parent/recordings/${id}?enrollmentId=${enrollmentId}`);
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Failed to open the recording.");

      setPlaying({ id, url: data.url });
    } catch (err) {
      console.error(err);
      setPlayError(err instanceof Error ? err.message : "Unable to open the recording.");
    } finally {
      setOpeningId(null);
    }
  }

  if (loading) return <p className="text-sm text-pd-ink3">Loading recordings…</p>;

  return (
    <div className="space-y-3">
      {(error || playError) && (
        <ErrorBanner size="compact" spacing={false}>
          {error || playError}
        </ErrorBanner>
      )}

      {recordings.length === 0 && !error ? (
        <div className="rounded-2xl border border-pd-line bg-white p-6 text-center text-sm text-pd-ink3">
          No recordings right now. They appear a little after a class ends and stay for 7 days.
        </div>
      ) : (
        recordings.map((r) => (
          <div key={r.id} className="rounded-2xl border border-pd-line bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-heading font-semibold text-pd-ink">
                  {format(r.classStartsAt, true)}
                  {r.part ? `, part ${r.part}` : ""}
                </p>
                <p className="text-xs text-pd-ink3">Available until {format(r.availableUntil)}</p>
              </div>

              {playing?.id === r.id ? (
                <button
                  type="button"
                  onClick={() => setPlaying(null)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-pd-ink2"
                >
                  <X size={16} /> Close
                </button>
              ) : (
                <button
                  type="button"
                  disabled={openingId === r.id}
                  onClick={() => watch(r.id)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                >
                  <PlayCircle size={16} /> {openingId === r.id ? "Opening…" : "Watch"}
                </button>
              )}
            </div>

            {playing?.id === r.id && (
              <video
                src={playing.url}
                controls
                autoPlay
                playsInline
                controlsList="nodownload"
                disablePictureInPicture
                onContextMenu={(e) => e.preventDefault()}
                className="mt-3 aspect-video w-full rounded-xl bg-black"
              />
            )}
          </div>
        ))
      )}
    </div>
  );
}

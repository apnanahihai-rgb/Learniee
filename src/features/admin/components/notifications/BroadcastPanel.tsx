"use client";

import { useCallback, useEffect, useState } from "react";

import AdminConfirmDialog from "@/features/admin/components/ui/AdminConfirmDialog";
import { ADMIN_CARD, ADMIN_CONTROL, adminBtn } from "@/features/admin/components/ui/adminStyles";
import { AdminErrorNote, AdminLoadingState } from "@/features/admin/components/ui/design";

interface Audience {
  key: string;
  label: string;
  count: number;
}

interface Broadcast {
  id: string;
  subject: string;
  recipientCount: number;
  sent: number;
  failed: number;
  createdAt: string;
}

export default function BroadcastPanel() {
  const [audiences, setAudiences] = useState<Audience[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [showInApp, setShowInApp] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [testing, setTesting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications/broadcasts");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAudiences(data.audiences);
      setBroadcasts(data.broadcasts);
    } catch {
      setError("Unable to load the groups.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const total = audiences
    .filter((audience) => chosen.includes(audience.key))
    .reduce((sum, audience) => sum + audience.count, 0);
  const ready = total > 0 && subject.trim() !== "" && message.trim() !== "";

  async function send(): Promise<string | null> {
    const res = await fetch("/api/admin/notifications/broadcasts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, message, audiences: chosen, showInApp }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) return data.error || "Failed to send the message.";

    setConfirming(false);
    setSubject("");
    setMessage("");
    setChosen([]);
    setDone(`Queued for ${data.recipientCount} people. Emails go out over the next few minutes.`);
    await load();
    return null;
  }

  async function sendTest() {
    setTesting(true);
    setError("");
    setDone("");

    try {
      const res = await fetch("/api/admin/notifications/broadcasts/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to send the test.");
      setDone(`Test sent to ${data.sentTo}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send the test.");
    } finally {
      setTesting(false);
    }
  }

  if (loading) return <AdminLoadingState />;

  return (
    <div className="flex flex-col gap-4">
      {error && <AdminErrorNote>{error}</AdminErrorNote>}
      {done && <p className="text-sm font-semibold text-pd-green">{done}</p>}

      <section className={`${ADMIN_CARD} flex flex-col gap-4 p-5`}>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Send to</legend>
          {audiences.map((audience) => (
            <label key={audience.key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={chosen.includes(audience.key)}
                onChange={(event) =>
                  setChosen((prev) =>
                    event.target.checked
                      ? [...prev, audience.key]
                      : prev.filter((key) => key !== audience.key),
                  )
                }
              />
              {audience.label} ({audience.count})
            </label>
          ))}
        </fieldset>

        <label className="flex flex-col gap-1 text-sm font-semibold">
          Subject
          <input
            className={ADMIN_CONTROL}
            value={subject}
            maxLength={150}
            onChange={(event) => setSubject(event.target.value)}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm font-semibold">
          Message
          <textarea
            className="min-h-40 w-full rounded-xl border border-pd-line2 bg-white p-4 font-normal outline-none focus:border-pd-brand focus:ring-4 focus:ring-pd-b100"
            value={message}
            maxLength={5000}
            onChange={(event) => setMessage(event.target.value)}
          />
        </label>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4"
            checked={showInApp}
            onChange={(event) => setShowInApp(event.target.checked)}
          />
          Also show it in the notification bell (parents and teachers)
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={adminBtn("out")}
            disabled={testing || !subject.trim() || !message.trim()}
            onClick={sendTest}
          >
            {testing ? "Sending…" : "Send test to me"}
          </button>
          <button
            type="button"
            className={adminBtn("pri")}
            disabled={!ready}
            onClick={() => {
              setDone("");
              setConfirming(true);
            }}
          >
            Review and send
          </button>
        </div>
      </section>

      {broadcasts.length > 0 && (
        <section className={`${ADMIN_CARD} p-5`}>
          <h2 className="mb-2 font-heading text-[19px] font-semibold">Sent messages</h2>
          <ul>
            {broadcasts.map((broadcast) => (
              <li key={broadcast.id} className="border-t border-pd-line py-2 text-sm">
                <b className="block font-semibold">{broadcast.subject}</b>
                <small className="text-xs text-pd-ink3">
                  {new Date(broadcast.createdAt).toLocaleString("en-IN")} · {broadcast.sent} of{" "}
                  {broadcast.recipientCount} sent
                  {broadcast.failed > 0 ? ` · ${broadcast.failed} failed` : ""}
                </small>
              </li>
            ))}
          </ul>
        </section>
      )}

      {confirming && (
        <AdminConfirmDialog
          title="Send this email?"
          confirmLabel="Send"
          onCancel={() => setConfirming(false)}
          onConfirm={send}
        >
          “{subject}” will be emailed to up to {total} people. It can’t be recalled.
        </AdminConfirmDialog>
      )}
    </div>
  );
}

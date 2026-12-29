"use client";

import { useCallback, useEffect, useState } from "react";

type Channel = "inApp" | "email";

interface PreferenceType {
  type: string;
  label: string;
  locked: boolean;
  inApp: boolean;
  email: boolean;
  inAppAvailable: boolean;
  emailAvailable: boolean;
}

interface PreferenceCategory {
  key: string;
  label: string;
  types: PreferenceType[];
}

const CHANNELS: Array<{ key: Channel; label: string }> = [
  { key: "inApp", label: "App" },
  { key: "email", label: "Email" },
];

const available = (item: PreferenceType, channel: Channel) =>
  !item.locked && (channel === "inApp" ? item.inAppAvailable : item.emailAvailable);

/** "Choose what you get" card, shared by the Parent and Teacher settings tabs. */
export default function NotificationPreferences() {
  const [categories, setCategories] = useState<PreferenceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/preferences");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCategories(data.categories);
    } catch (err) {
      console.error(err);
      setError("Unable to load your notification choices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(types: string[], channel: Channel, value: boolean) {
    setSaving(true);
    setError("");
    setCategories((prev) =>
      prev.map((category) => ({
        ...category,
        types: category.types.map((item) =>
          types.includes(item.type) ? { ...item, [channel]: value } : item,
        ),
      })),
    );

    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes: types.map((type) => ({ type, [channel]: value })) }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setError("Couldn’t save that change.");
      await load();
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-pd-line bg-white p-5">
      <div>
        <h2 className="font-heading text-lg font-semibold text-pd-ink">Choose what you get</h2>
        <p className="text-[13px] text-pd-ink3">
          Pick the alerts you want in the app and by email. Payment receipts are always emailed.
        </p>
      </div>

      {error && <p className="text-[13px] font-semibold text-pd-red">{error}</p>}
      {loading && <p className="text-[13px] text-pd-ink3">Loading…</p>}

      {categories.map((category) => (
        <details key={category.key} className="rounded-xl border border-pd-line px-4 py-2">
          <summary className="cursor-pointer py-1 font-semibold text-pd-ink">
            {category.label}
          </summary>

          <table className="mt-2 w-full text-sm">
            <thead>
              <tr>
                <th className="text-left text-xs font-semibold text-pd-ink3">Alert</th>
                {CHANNELS.map((channel) => {
                  const items = category.types.filter((item) => available(item, channel.key));
                  const allOn = items.length > 0 && items.every((item) => item[channel.key]);

                  return (
                    <th key={channel.key} className="w-16 text-xs font-semibold text-pd-ink3">
                      <label className="flex flex-col items-center gap-1">
                        {channel.label}
                        <input
                          type="checkbox"
                          aria-label={`All ${category.label} by ${channel.label}`}
                          checked={allOn}
                          disabled={saving || items.length === 0}
                          onChange={(event) =>
                            save(
                              items.map((item) => item.type),
                              channel.key,
                              event.target.checked,
                            )
                          }
                        />
                      </label>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {category.types.map((item) => (
                <tr key={item.type} className="border-t border-pd-line">
                  <td className="py-2 text-pd-ink2">{item.label}</td>
                  {CHANNELS.map((channel) => (
                    <td key={channel.key} className="text-center">
                      <input
                        type="checkbox"
                        aria-label={`${item.label} by ${channel.label}`}
                        checked={item[channel.key]}
                        disabled={saving || !available(item, channel.key)}
                        onChange={(event) =>
                          save([item.type], channel.key, event.target.checked)
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
    </section>
  );
}

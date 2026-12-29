"use client";

import { useCallback, useEffect, useState } from "react";

import { ADMIN_CARD } from "@/features/admin/components/ui/adminStyles";
import { AdminErrorNote, AdminLoadingState } from "@/features/admin/components/ui/design";

interface Row {
  type: string;
  label: string;
  roles: string[];
  inApp: boolean;
  email: boolean;
}

interface Category {
  key: string;
  label: string;
  types: Row[];
}

const ROLE_LABEL: Record<string, string> = { PARENT: "Parents", TEACHER: "Teachers", ADMIN: "Admin" };

export default function TypeSwitchesPanel() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications/types");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCategories(data.categories);
    } catch {
      setError("Unable to load the notification types.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(next: Row) {
    setBusy(next.type);
    setError("");

    try {
      const res = await fetch("/api/admin/notifications/types", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: next.type, inApp: next.inApp, email: next.email }),
      });
      if (!res.ok) throw new Error();
      await load();
    } catch {
      setError("Couldn’t save that switch.");
    } finally {
      setBusy("");
    }
  }

  if (loading) return <AdminLoadingState />;

  return (
    <div className="flex flex-col gap-4">
      {error && <AdminErrorNote>{error}</AdminErrorNote>}

      {categories.map((category) => (
        <section key={category.key} className={`${ADMIN_CARD} p-5`}>
          <h2 className="mb-2 font-heading text-[19px] font-semibold">{category.label}</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-pd-ink3">
                <th className="text-left font-semibold">Type</th>
                <th className="w-16 font-semibold">App</th>
                <th className="w-16 font-semibold">Email</th>
              </tr>
            </thead>
            <tbody>
              {category.types.map((row) => (
                <tr key={row.type} className="border-t border-pd-line">
                  <td className="py-2">
                    <b className="font-semibold">{row.label}</b>
                    <small className="block text-xs text-pd-ink3">
                      {row.roles.map((role) => ROLE_LABEL[role] ?? role).join(", ")}
                    </small>
                  </td>
                  {(["inApp", "email"] as const).map((channel) => (
                    <td key={channel} className="text-center">
                      <input
                        type="checkbox"
                        className="size-4"
                        aria-label={`${row.label}: ${channel === "inApp" ? "app" : "email"}`}
                        checked={row[channel]}
                        disabled={busy === row.type}
                        onChange={(event) => save({ ...row, [channel]: event.target.checked })}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

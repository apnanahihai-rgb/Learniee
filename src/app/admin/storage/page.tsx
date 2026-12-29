import { redirect } from "next/navigation";

import {
  AdminDataTable,
  AdminEmptyState,
  AdminErrorNote,
  AdminHead,
  AdminStack,
  AdminStats,
} from "@/features/admin/components/ui/design";
import { getStorageUsage } from "@/features/admin/server/storageUsage.service";
import { requireAdmin } from "@/lib/verifyAdmin";

function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  const unit = bytes > 0 ? Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1) : 0;
  const value = bytes / 1024 ** unit;

  return `${value.toFixed(unit === 0 || value >= 100 ? 0 : 1)} ${units[unit]}`;
}

/** Admin: how much space uploaded files and recordings take in S3. */
export default async function StoragePage() {
  if (!(await requireAdmin())) redirect("/login");

  const usage = await getStorageUsage();

  return (
    <AdminStack>
      <AdminHead
        crumbs={[{ label: "Overview", href: "/admin" }, { label: "System" }]}
        title="File space"
        description="Space used by uploaded files and class recordings. Counted each time you open this page."
      />

      {!usage.ok ? (
        <AdminErrorNote>{usage.message}</AdminErrorNote>
      ) : usage.files === 0 ? (
        <AdminEmptyState title="No files yet" message="Uploads and recordings will be counted here." />
      ) : (
        <>
          {usage.partial && (
            <AdminErrorNote>
              There are more files than this page can count. The totals below are lower than the real figure.
            </AdminErrorNote>
          )}

          <AdminStats
            items={[
              { label: "Space used", value: formatBytes(usage.bytes) },
              { label: "Files", value: usage.files.toLocaleString("en-IN") },
            ]}
          />

          <AdminDataTable
            rows={usage.folders}
            rowKey={(f) => f.folder || "other"}
            columns={[
              { label: "Folder", block: true, render: (f) => <b className="font-semibold">{f.label}</b> },
              { label: "Files", render: (f) => f.files.toLocaleString("en-IN") },
              { label: "Space", render: (f) => formatBytes(f.bytes) },
              {
                label: "Share",
                render: (f) => `${usage.bytes ? Math.round((f.bytes / usage.bytes) * 100) : 0}%`,
              },
            ]}
          />
        </>
      )}
    </AdminStack>
  );
}

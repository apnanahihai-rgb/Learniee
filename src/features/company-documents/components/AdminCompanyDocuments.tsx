"use client";

import { useState, type FormEvent } from "react";

import AdminConfirmDialog from "@/features/admin/components/ui/AdminConfirmDialog";
import { ADMIN_CARD, adminBtn } from "@/features/admin/components/ui/adminStyles";
import {
  AdminEmptyState,
  AdminErrorNote,
  AdminHead,
  AdminLoadingState,
  AdminStack,
} from "@/features/admin/components/ui/design";
import { uploadFileToS3 } from "@/lib/uploadFileToS3";

import { useCompanyDocuments } from "../hooks/useCompanyDocuments";
import { AUDIENCE_OPTIONS, DEFAULT_AUDIENCES, type Audience, type CompanyDocumentItem } from "../types";

const INPUT = "w-full rounded-[10px] border border-pd-line bg-white px-3 py-2 text-sm outline-none focus:border-pd-brand";

function AudienceBoxes({
  value,
  disabled,
  onChange,
}: {
  value: Audience[];
  disabled?: boolean;
  onChange: (next: Audience[]) => void;
}) {
  return (
    <fieldset disabled={disabled} className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <legend className="mb-1 text-xs font-semibold text-pd-ink3">Who can see it</legend>
      {AUDIENCE_OPTIONS.map((option) => (
        <label key={option.value} className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={value.includes(option.value)}
            onChange={(e) =>
              onChange(e.target.checked ? [...value, option.value] : value.filter((v) => v !== option.value))
            }
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

async function send(url: string, method: string, body?: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return null;
    const data = await res.json().catch(() => ({}));
    return data.error || "Something went wrong.";
  } catch {
    return "Could not reach the server.";
  }
}

/** Admin: upload company papers and choose who can see each one. */
export default function AdminCompanyDocuments() {
  const { documents, loading, error, reload } = useCompanyDocuments();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [audiences, setAudiences] = useState<Audience[]>(DEFAULT_AUDIENCES);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [deleting, setDeleting] = useState<CompanyDocumentItem | null>(null);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!file || !title.trim()) {
      setProblem("Add a title and choose a file.");
      return;
    }

    setBusy(true);
    setProblem("");

    try {
      const fileKey = await uploadFileToS3({ file, folder: "company-documents" });
      const message = await send("/api/admin/company-documents", "POST", {
        title,
        description,
        fileKey,
        fileName: file.name,
        contentType: file.type,
        sizeBytes: file.size,
        audiences,
      });
      if (message) throw new Error(message);

      form.reset();
      setFile(null);
      setTitle("");
      setDescription("");
      setAudiences(DEFAULT_AUDIENCES);
      await reload();
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function changeAudiences(id: string, next: Audience[]) {
    setBusy(true);
    const message = await send(`/api/admin/company-documents/${id}`, "PATCH", { audiences: next });
    setProblem(message ?? "");
    await reload();
    setBusy(false);
  }

  return (
    <AdminStack>
      <AdminHead title="Company papers" description="Upload company documents and choose who can see them." />

      <AdminErrorNote>{problem || error}</AdminErrorNote>

      <form onSubmit={upload} className={`${ADMIN_CARD} flex flex-col gap-3 p-5`}>
        <input
          className={INPUT}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          aria-label="Title"
          maxLength={150}
        />
        <input
          className={INPUT}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description (optional)"
          aria-label="Description"
          maxLength={500}
        />
        <input
          type="file"
          aria-label="File"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-sm"
        />
        <AudienceBoxes value={audiences} onChange={setAudiences} />
        <button type="submit" disabled={busy} className={`${adminBtn("pri")} self-start`}>
          {busy ? "Please wait…" : "Upload paper"}
        </button>
      </form>

      {loading ? (
        <AdminLoadingState />
      ) : documents.length === 0 ? (
        <AdminEmptyState title="No company papers yet" message="Upload the first one above." />
      ) : (
        <ul className="flex flex-col gap-3">
          {documents.map((doc) => (
            <li key={doc.id} className={`${ADMIN_CARD} flex flex-wrap items-center gap-4 p-4`}>
              <div className="min-w-0 flex-1 basis-[220px]">
                <b className="block break-words font-heading text-[15px] font-semibold">{doc.title}</b>
                {doc.description && <p className="text-[13px] text-pd-ink2">{doc.description}</p>}
                <a
                  href={`/api/company-documents/${doc.id}/file`}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-xs font-semibold text-pd-brand underline"
                >
                  {doc.fileName}
                </a>
              </div>
              <AudienceBoxes
                value={doc.audiences ?? []}
                disabled={busy}
                onChange={(next) => void changeAudiences(doc.id, next)}
              />
              <button type="button" className={adminBtn("dng")} onClick={() => setDeleting(doc)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      {deleting && (
        <AdminConfirmDialog
          title="Delete this paper?"
          confirmLabel="Delete"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            const message = await send(`/api/admin/company-documents/${deleting.id}`, "DELETE");
            if (message) return message;
            setDeleting(null);
            await reload();
            return null;
          }}
        >
          “{deleting.title}” will be removed for everyone.
        </AdminConfirmDialog>
      )}
    </AdminStack>
  );
}

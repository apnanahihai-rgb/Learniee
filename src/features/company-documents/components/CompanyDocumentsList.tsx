"use client";

import { FileText } from "lucide-react";

import { useCompanyDocuments } from "../hooks/useCompanyDocuments";

const LINK = "rounded-full border border-pd-line px-4 py-1.5 text-[13px] font-semibold text-pd-brand-d hover:bg-pd-b50";

/** Read-only list for teachers, staff and parents. */
export default function CompanyDocumentsList({ showHeading = true }: { showHeading?: boolean }) {
  const { documents, loading, error } = useCompanyDocuments();

  return (
    <div className={showHeading ? "mx-auto max-w-[1000px] px-4 pb-12 pt-6 sm:px-6" : ""}>
      {showHeading && <h1 className="mb-4 font-heading text-[26px] font-semibold text-pd-ink">Company papers</h1>}

      {error && <p role="alert" className="mb-3 rounded-xl bg-pd-red-bg px-4 py-3 text-sm font-semibold text-pd-red">{error}</p>}

      {loading ? (
        <p className="text-sm text-pd-ink3">Loading…</p>
      ) : documents.length === 0 ? (
        !error && <p className="text-sm text-pd-ink3">No company papers have been shared with you yet.</p>
      ) : (
        <ul className="divide-y divide-pd-line rounded-2xl border border-pd-line bg-white">
          {documents.map((doc) => (
            <li key={doc.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              <FileText size={20} aria-hidden="true" className="shrink-0 text-pd-brand" />
              <div className="min-w-0 flex-1 basis-[220px]">
                <b className="block break-words text-[15px] font-semibold text-pd-ink">{doc.title}</b>
                {doc.description && <p className="text-[13px] text-pd-ink2">{doc.description}</p>}
                <p className="truncate text-xs text-pd-ink3">{doc.fileName}</p>
              </div>
              <a className={LINK} href={`/api/company-documents/${doc.id}/file`} target="_blank" rel="noreferrer">
                Open
              </a>
              <a className={LINK} href={`/api/company-documents/${doc.id}/file?download=1`}>
                Download
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

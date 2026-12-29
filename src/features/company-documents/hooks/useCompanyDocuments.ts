"use client";

import { useCallback, useEffect, useState } from "react";

import type { CompanyDocumentItem } from "../types";

export function useCompanyDocuments() {
  const [documents, setDocuments] = useState<CompanyDocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/company-documents");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load company papers.");
      setDocuments(data.documents);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load company papers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { documents, loading, error, reload };
}

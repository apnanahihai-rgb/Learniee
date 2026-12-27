"use client";

import { useCallback, useEffect, useState } from "react";

import { useAutoRefresh } from "@/features/shared/hooks/useAutoRefresh";

export interface ClassRecordingItem {
  id: string;
  classStartsAt: string;
  availableUntil: string;
  part: number | null;
}

async function fetchRecordings(enrollmentId: string): Promise<ClassRecordingItem[]> {
  const res = await fetch(`/api/parent/recordings?enrollmentId=${enrollmentId}`);
  const data = await res.json();

  if (!res.ok) throw new Error(data.error || "Failed to load recordings.");

  return data.recordings;
}

/** The recordings the Parent can watch for one enrollment. */
export function useParentRecordings(enrollmentId: string) {
  const [recordings, setRecordings] = useState<ClassRecordingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    () =>
      fetchRecordings(enrollmentId)
        .then((list) => {
          setRecordings(list);
          setError("");
        })
        .catch((err) => {
          console.error(err);
          setError(err instanceof Error ? err.message : "Unable to load recordings.");
        })
        .finally(() => setLoading(false)),
    [enrollmentId],
  );

  useEffect(() => {
    load();
  }, [load]);

  useAutoRefresh(() => load(), { paths: ["/api/parent/recordings"] });

  return { recordings, loading, error };
}

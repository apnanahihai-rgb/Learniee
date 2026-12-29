import "server-only";

import { ListObjectsV2Command } from "@aws-sdk/client-s3";

import { S3_BUCKET, s3Client } from "@/lib/s3";

/** Up to 1,000 files per page, so this stops after 200,000 files. */
const MAX_PAGES = 200;

const FOLDER_LABELS: Record<string, string> = {
  "teacher-documents": "Teacher documents",
  "child-photos": "Child photos",
  "course-media": "Course photos and videos",
  homework: "Homework",
  resources: "Resource library",
  "blog-images": "Blog images",
  "community-files": "Community files",
  "company-documents": "Company papers",
  recordings: "Class recordings",
};

export interface FolderUsage {
  folder: string;
  label: string;
  files: number;
  bytes: number;
}

export type StorageUsage =
  | { ok: true; folders: FolderUsage[]; files: number; bytes: number; partial: boolean }
  | { ok: false; message: string };

/** Adds up every object in the uploads bucket, grouped by its top folder. */
export async function getStorageUsage(): Promise<StorageUsage> {
  if (!S3_BUCKET) {
    return { ok: false, message: "AWS_S3_BUCKET_NAME is not set on this server." };
  }

  const totals = new Map<string, { files: number; bytes: number }>();
  let token: string | undefined;
  let pages = 0;

  try {
    do {
      const page = await s3Client.send(
        new ListObjectsV2Command({ Bucket: S3_BUCKET, ContinuationToken: token }),
      );

      for (const object of page.Contents ?? []) {
        const key = object.Key ?? "";
        const folder = key.includes("/") ? key.slice(0, key.indexOf("/")) : "";
        const total = totals.get(folder) ?? { files: 0, bytes: 0 };

        total.files += 1;
        total.bytes += object.Size ?? 0;
        totals.set(folder, total);
      }

      token = page.IsTruncated ? page.NextContinuationToken : undefined;
      pages += 1;
    } while (token && pages < MAX_PAGES);
  } catch (error) {
    console.error("Storage usage listing failed:", error);

    const denied = error instanceof Error && error.name === "AccessDenied";

    return {
      ok: false,
      message: denied
        ? `The storage user is not allowed to list files. In AWS, give it s3:ListBucket on arn:aws:s3:::${S3_BUCKET}.`
        : "Could not read the file storage. Check the server logs.",
    };
  }

  const folders = [...totals]
    .map(([folder, total]) => ({
      folder,
      label: FOLDER_LABELS[folder] ?? (folder || "Other files"),
      ...total,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  return {
    ok: true,
    folders,
    files: folders.reduce((sum, f) => sum + f.files, 0),
    bytes: folders.reduce((sum, f) => sum + f.bytes, 0),
    partial: Boolean(token),
  };
}

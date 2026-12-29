import "server-only";

import { prisma } from "@/lib/prisma";
import { createPresignedFileLink, deleteS3Object } from "@/lib/s3";

import { AUDIENCE_OPTIONS, type Audience, type CompanyDocumentItem } from "../types";

const KEY_PREFIX = "company-documents/";

export class CompanyDocumentError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

function cleanText(value: unknown, label: string, max: number): string {
  const text = typeof value === "string" ? value.trim() : "";

  if (!text) throw new CompanyDocumentError(`${label} is required.`);
  if (text.length > max) throw new CompanyDocumentError(`${label} is too long (max ${max} characters).`);

  return text;
}

/** An empty list is allowed: only Admin sees the paper. */
function cleanAudiences(value: unknown): Audience[] {
  if (!Array.isArray(value)) throw new CompanyDocumentError("Choose who can see this paper.");

  return AUDIENCE_OPTIONS.map((option) => option.value).filter((audience) => value.includes(audience));
}

/** `viewer` null = Admin (everything, including who can see it). */
export async function listCompanyDocuments(viewer: Audience | null): Promise<CompanyDocumentItem[]> {
  const rows = await prisma.companyDocument.findMany({
    where: viewer ? { audiences: { has: viewer } } : undefined,
    orderBy: { createdAt: "desc" },
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    fileName: row.fileName,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
    ...(viewer ? {} : { audiences: row.audiences }),
  }));
}

export async function addCompanyDocument(input: Record<string, unknown>, adminSub: string) {
  const fileKey = typeof input.fileKey === "string" ? input.fileKey.trim() : "";

  if (!fileKey.startsWith(KEY_PREFIX) || fileKey.includes("..")) {
    throw new CompanyDocumentError("Invalid file upload.");
  }

  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (description.length > 500) throw new CompanyDocumentError("Description is too long (max 500 characters).");

  const size = Number(input.sizeBytes);

  await prisma.companyDocument.create({
    data: {
      title: cleanText(input.title, "Title", 150),
      description: description || null,
      fileKey,
      fileName: cleanText(input.fileName, "File name", 255),
      contentType: cleanText(input.contentType, "File type", 150),
      sizeBytes: Number.isInteger(size) && size >= 0 && size <= 2_147_483_647 ? size : null,
      audiences: cleanAudiences(input.audiences),
      uploadedBySub: adminSub,
    },
  });
}

export async function setCompanyDocumentAudiences(id: string, audiences: unknown) {
  const result = await prisma.companyDocument.updateMany({
    where: { id },
    data: { audiences: cleanAudiences(audiences) },
  });

  if (result.count === 0) throw new CompanyDocumentError("Paper not found.", 404);
}

export async function deleteCompanyDocument(id: string) {
  const row = await prisma.companyDocument.findUnique({ where: { id }, select: { fileKey: true } });
  if (!row) throw new CompanyDocumentError("Paper not found.", 404);

  await prisma.companyDocument.delete({ where: { id } });

  // Best effort: a failure leaves an unused file, never a broken row.
  await deleteS3Object(row.fileKey).catch((error) => console.error("Company paper file delete failed:", error));
}

/** Short-lived link, only if `viewer` may see the paper (null = Admin). */
export async function getCompanyDocumentLink(id: string, viewer: Audience | null, download: boolean) {
  const row = await prisma.companyDocument.findFirst({
    where: { id, ...(viewer ? { audiences: { has: viewer } } : {}) },
  });

  if (!row) throw new CompanyDocumentError("Paper not found.", 404);

  return createPresignedFileLink(row.fileKey, {
    fileName: row.fileName,
    contentType: row.contentType,
    download,
  });
}

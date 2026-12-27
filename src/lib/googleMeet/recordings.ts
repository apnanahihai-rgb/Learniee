import "server-only";
import { DRIVE_SCOPE, GoogleMeetError, MEET_V2, cachedTokens, getAccessToken, normaliseEmail } from "./auth";
import { meetRequest, withRetry } from "./request";

/** Finding a room's recordings (Meet API) and moving the files (Drive API). */

const DRIVE_FILES = "https://www.googleapis.com/drive/v3/files";
/** Long enough to stream a multi-hour recording. */
const DOWNLOAD_TIMEOUT_MS = 15 * 60_000;

export interface MeetConference {
  /** "conferenceRecords/abc" */
  name: string;
  startTime?: string;
}

export interface MeetRecording {
  /** "conferenceRecords/abc/recordings/xyz" */
  name: string;
  state?: string;
  startTime?: string;
  endTime?: string;
  driveDestination?: { file?: string };
}

/** Every meeting held in a room. Google keeps these for 30 days. */
export async function listRoomConferences(
  spaceName: string,
  organizerEmail: string,
): Promise<MeetConference[]> {
  const query = new URLSearchParams({ filter: `space.name = "${spaceName}"`, pageSize: "100" });
  const data = await withRetry(() =>
    meetRequest<{ conferenceRecords?: MeetConference[] }>(
      organizerEmail,
      `${MEET_V2}/conferenceRecords?${query.toString()}`,
      undefined,
      "GET",
    ),
  );

  return data.conferenceRecords ?? [];
}

export async function listConferenceRecordings(
  conferenceName: string,
  organizerEmail: string,
): Promise<MeetRecording[]> {
  const data = await withRetry(() =>
    meetRequest<{ recordings?: MeetRecording[] }>(
      organizerEmail,
      `${MEET_V2}/${conferenceName}/recordings?pageSize=100`,
      undefined,
      "GET",
    ),
  );

  return data.recordings ?? [];
}

async function driveRequest(
  organizerEmail: string,
  path: string,
  init: RequestInit = {},
  timeoutMs = 20_000,
): Promise<Response> {
  const token = await getAccessToken(organizerEmail, DRIVE_SCOPE);
  const res = await fetch(`${DRIVE_FILES}/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    if (res.status === 401) cachedTokens.delete(`${normaliseEmail(organizerEmail)} ${DRIVE_SCOPE}`);

    const text = (await res.text().catch(() => "")).slice(0, 300);

    throw new GoogleMeetError(`Google Drive API ${res.status}: ${text}`, res.status);
  }

  return res;
}

export async function getDriveFileSize(fileId: string, organizerEmail: string): Promise<number> {
  const res = await driveRequest(organizerEmail, `${encodeURIComponent(fileId)}?fields=size`);
  const size = Number(((await res.json()) as { size?: string }).size);

  if (!Number.isFinite(size) || size <= 0) {
    throw new GoogleMeetError("Google Drive returned no size for the recording.");
  }

  return size;
}

export async function downloadDriveFile(fileId: string, organizerEmail: string): Promise<Response> {
  return driveRequest(
    organizerEmail,
    `${encodeURIComponent(fileId)}?alt=media`,
    {},
    DOWNLOAD_TIMEOUT_MS,
  );
}

/** Ignores "already gone". */
async function removeFromDrive(
  organizerEmail: string,
  path: string,
  init: RequestInit,
): Promise<void> {
  try {
    await driveRequest(organizerEmail, path, init);
  } catch (err) {
    if (!(err instanceof GoogleMeetError && err.status === 404)) throw err;
  }
}

/** To the Drive bin, which Google empties after 30 days (a safety net). */
export function trashDriveFile(fileId: string, organizerEmail: string): Promise<void> {
  return removeFromDrive(organizerEmail, encodeURIComponent(fileId), {
    method: "PATCH",
    body: JSON.stringify({ trashed: true }),
  });
}

/** Permanent. */
export function deleteDriveFile(fileId: string, organizerEmail: string): Promise<void> {
  return removeFromDrive(organizerEmail, encodeURIComponent(fileId), { method: "DELETE" });
}

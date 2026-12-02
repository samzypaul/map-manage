import { JWT } from "google-auth-library";

/**
 * Minimal Google Drive v3 comments client, authenticated as a service account.
 *
 * Setup: create a service account in Google Cloud, enable the Google Drive API,
 * then set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.
 * Each Google Doc must be shared with the service account email as a
 * Commenter (or Editor) for comments to sync.
 */

const DRIVE = "https://www.googleapis.com/drive/v3";
const SCOPES = ["https://www.googleapis.com/auth/drive"];

export function googleServiceAccountEmail(): string | null {
  return process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() || null;
}

function privateKey(): string | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();
  if (!raw) return null;
  // .env files usually store the PEM with literal "\n"; also accept surrounding quotes.
  return raw.replace(/^"|"$/g, "").replace(/\\n/g, "\n");
}

export function isGoogleSyncConfigured(): boolean {
  return !!googleServiceAccountEmail() && !!privateKey();
}

let client: JWT | null = null;
function jwt(): JWT {
  const email = googleServiceAccountEmail();
  const key = privateKey();
  if (!email || !key) throw new GoogleDriveError("Google sync isn’t configured on the server.", 0);
  client ??= new JWT({ email, key, scopes: SCOPES });
  return client;
}

export class GoogleDriveError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function drive<T>(path: string, init: { method?: string; body?: unknown; query?: Record<string, string> } = {}): Promise<T> {
  const { token } = await jwt().getAccessToken();
  const url = new URL(DRIVE + path);
  for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, v);
  url.searchParams.set("supportsAllDrives", "true");
  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  if (res.status === 204) return undefined as T;
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    const email = googleServiceAccountEmail();
    const message =
      res.status === 404 || res.status === 403
        ? `The hub can’t reach this Google Doc. Share it with ${email} as a Commenter.`
        : `Google Drive returned ${res.status}. ${detail.slice(0, 200)}`;
    throw new GoogleDriveError(message, res.status);
  }
  return (await res.json()) as T;
}

/* ── Types (only the fields we request) ──────────────────────────────────── */

export type DriveAuthor = { displayName?: string; emailAddress?: string; me?: boolean };
export type DriveReply = {
  id: string;
  content?: string;
  createdTime: string;
  modifiedTime?: string;
  deleted?: boolean;
  action?: string; // "resolve" | "reopen" for status only replies
  author?: DriveAuthor;
};
export type DriveComment = DriveReply & {
  resolved?: boolean;
  quotedFileContent?: { value?: string };
  replies?: DriveReply[];
};

const AUTHOR = "author(displayName,emailAddress,me)";
const REPLY_FIELDS = `id,content,createdTime,modifiedTime,deleted,action,${AUTHOR}`;
const COMMENT_FIELDS = `id,content,createdTime,modifiedTime,deleted,resolved,quotedFileContent(value),${AUTHOR},replies(${REPLY_FIELDS})`;

/* ── Calls ───────────────────────────────────────────────────────────────── */

export async function listComments(fileId: string): Promise<DriveComment[]> {
  const all: DriveComment[] = [];
  let pageToken: string | undefined;
  do {
    const page = await drive<{ comments?: DriveComment[]; nextPageToken?: string }>(`/files/${encodeURIComponent(fileId)}/comments`, {
      query: {
        includeDeleted: "true",
        pageSize: "100",
        fields: `nextPageToken,comments(${COMMENT_FIELDS})`,
        ...(pageToken ? { pageToken } : {}),
      },
    });
    all.push(...(page.comments ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return all;
}

export function createComment(fileId: string, content: string) {
  return drive<{ id: string }>(`/files/${encodeURIComponent(fileId)}/comments`, {
    method: "POST",
    body: { content },
    query: { fields: "id" },
  });
}

export function createReply(fileId: string, commentId: string, content: string) {
  return drive<{ id: string }>(`/files/${encodeURIComponent(fileId)}/comments/${encodeURIComponent(commentId)}/replies`, {
    method: "POST",
    body: { content },
    query: { fields: "id" },
  });
}

export function deleteComment(fileId: string, commentId: string) {
  return drive<void>(`/files/${encodeURIComponent(fileId)}/comments/${encodeURIComponent(commentId)}`, { method: "DELETE" });
}

export function deleteReply(fileId: string, commentId: string, replyId: string) {
  return drive<void>(
    `/files/${encodeURIComponent(fileId)}/comments/${encodeURIComponent(commentId)}/replies/${encodeURIComponent(replyId)}`,
    { method: "DELETE" },
  );
}

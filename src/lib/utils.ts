import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { differenceInCalendarDays, format, formatDistanceToNowStrict } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(d: Date | string | null | undefined, pattern = "d MMM yyyy") {
  if (!d) return "Not set";
  return format(new Date(d), pattern);
}

export function formatDateTime(d: Date | string | null | undefined) {
  if (!d) return "Not set";
  return format(new Date(d), "d MMM yyyy, HH:mm");
}

export function timeAgo(d: Date | string) {
  const date = new Date(d);
  const diff = differenceInCalendarDays(new Date(), date);
  if (diff === 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff < 30) return `${diff} days ago`;
  return formatDistanceToNowStrict(date, { addSuffix: true });
}

/** "2026-12-02" for <input type="date"> */
export function toDateInput(d: Date | string | null | undefined) {
  if (!d) return "";
  return format(new Date(d), "yyyy-MM-dd");
}

export function initials(name: string) {
  return name
    .replace(/^(Prof\.|Dr\.|Mr\.|Ms\.|Mrs\.)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Only allow http(s) links and site-relative paths to be rendered as hrefs. */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const u = new URL(trimmed);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function hostLabel(url: string) {
  if (url.startsWith("/")) return "Hosted on this hub";
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/**
 * File id of a Google Docs / Drive link, or null for anything else.
 * Handles docs.google.com/document/d/<id>/…, drive.google.com/file/d/<id>/…
 * and drive.google.com/open?id=<id>.
 */
export function googleDocIdFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    if (u.hostname === "docs.google.com" || u.hostname === "drive.google.com") {
      const m = u.pathname.match(/\/(?:document|file|spreadsheets|presentation)\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{10,})/);
      if (m) return m[1];
      const id = u.searchParams.get("id");
      if (id && /^[A-Za-z0-9_-]{10,}$/.test(id)) return id;
    }
  } catch {
    /* not a URL */
  }
  return null;
}

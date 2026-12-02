"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { syncGoogleComments } from "@/actions/reviews";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/utils";

/**
 * Shown on the review tab when the version's document link is a Google Doc.
 * Pulls new Google comments when the tab opens, and offers "Sync now".
 */
export function GoogleSyncBar({
  versionId,
  docUrl,
  configured,
  serviceAccountEmail,
  lastSyncedAt,
  error,
}: {
  versionId: string;
  docUrl: string;
  configured: boolean;
  serviceAccountEmail: string | null;
  lastSyncedAt: string | null;
  error: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [liveError, setLiveError] = useState<string | null>(null);
  const ran = useRef(false);

  function sync(force: boolean) {
    start(async () => {
      const res = await syncGoogleComments(versionId, force);
      setLiveError(res.error ?? null);
      if (res.changed || force) router.refresh();
    });
  }

  useEffect(() => {
    if (!configured || ran.current) return;
    ran.current = true;
    sync(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured]);

  const shownError = liveError ?? error;

  return (
    <div className="rounded-xl border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="inline-flex size-7 items-center justify-center rounded-md bg-[#1a73e8] text-[11px] font-bold text-white" aria-hidden>
          G
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-map-charcoal-deep">Linked to a Google Doc</p>
          <p className="text-xs text-muted-foreground">
            {configured
              ? `Comments sync both ways. ${lastSyncedAt ? `Last checked ${timeAgo(new Date(lastSyncedAt))}.` : "Not checked yet."}`
              : "Comment sync is off: the server has no Google service account configured."}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <a href={docUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink /> Open Doc
          </a>
        </Button>
        {configured ? (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => sync(true)}>
            {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />} Sync now
          </Button>
        ) : null}
      </div>
      {configured && shownError ? (
        <p role="alert" className="mt-3 flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {shownError}
            {serviceAccountEmail && !shownError.includes(serviceAccountEmail) ? (
              <> Make sure the Doc is shared with <code className="font-mono">{serviceAccountEmail}</code> as a Commenter.</>
            ) : null}
          </span>
        </p>
      ) : null}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyLinkButton({ url, label = "Copy link" }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      onClick={async () => {
        const absolute = url.startsWith("/") ? `${window.location.origin}${url}` : url;
        await navigator.clipboard.writeText(absolute);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? "Copied" : label}
    </Button>
  );
}

/** Optional embedded preview — many tools block iframes, so it is opt-in. */
export function InlinePreview({ url, title }: { url: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-3">
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen((o) => !o)}>
        {open ? <EyeOff /> : <Eye />}
        {open ? "Hide inline preview" : "Try inline preview"}
      </Button>
      {open ? (
        <div className="overflow-hidden rounded-lg border">
          <iframe src={url} title={`Preview of ${title}`} className="h-[520px] w-full bg-white" sandbox="allow-scripts allow-same-origin allow-popups allow-forms" />
          <p className="border-t bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            If this stays blank, the tool doesn’t allow embedding. Use “Launch tool” instead.
          </p>
        </div>
      ) : null}
    </div>
  );
}

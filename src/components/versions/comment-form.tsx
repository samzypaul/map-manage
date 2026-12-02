"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Lightbulb, Loader2, MessageSquare, Reply, Send, Trash2 } from "lucide-react";
import { addComment, deleteComment } from "@/actions/reviews";
import type { FormState } from "@/actions/form-state";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { useFormSubmit } from "@/lib/use-form-submit";

export function CommentForm({
  versionId,
  parentId,
  compact,
  onDone,
  autoFocus,
}: {
  versionId: string;
  parentId?: string;
  compact?: boolean;
  onDone?: () => void;
  autoFocus?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<"COMMENT" | "RECOMMENDATION">("COMMENT");
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await addComment(versionId, prev, fd);
    if (res?.ok) {
      formRef.current?.reset();
      setType("COMMENT");
      onDone?.();
    }
    return res;
  }, undefined);
  const onSubmit = useFormSubmit(action);

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-2">
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
      <input type="hidden" name="type" value={type} />
      <label htmlFor={`comment-${parentId ?? "root"}`} className="sr-only">
        {parentId ? "Write a reply" : "Write a comment or recommendation"}
      </label>
      <Textarea
        id={`comment-${parentId ?? "root"}`}
        name="content"
        rows={compact ? 2 : 3}
        autoFocus={autoFocus}
        required
        placeholder={parentId ? "Write a reply…" : type === "RECOMMENDATION" ? "What do you recommend the team does?" : "Share feedback on this version…"}
        aria-invalid={!!state?.fieldErrors?.content}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!parentId ? (
          <div className="flex rounded-md border p-0.5 text-xs" role="radiogroup" aria-label="Type of feedback">
            {(
              [
                ["COMMENT", "Comment", MessageSquare],
                ["RECOMMENDATION", "Recommendation", Lightbulb],
              ] as const
            ).map(([val, label, Icon]) => (
              <button
                key={val}
                type="button"
                role="radio"
                aria-checked={type === val}
                onClick={() => setType(val)}
                className={cn(
                  "flex items-center gap-1.5 rounded px-2.5 py-1 font-medium text-muted-foreground",
                  type === val && (val === "RECOMMENDATION" ? "bg-map-gold text-map-charcoal-deep" : "bg-map-charcoal text-white"),
                )}
              >
                <Icon className="size-3.5" /> {label}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          {state?.fieldErrors?.content ? <span className="text-xs text-destructive">{state.fieldErrors.content}</span> : null}
          {onDone && parentId ? (
            <Button type="button" variant="ghost" size="sm" onClick={onDone}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Send />}
            {parentId ? "Reply" : type === "RECOMMENDATION" ? "Post recommendation" : "Post comment"}
          </Button>
        </div>
      </div>
      {state?.error && !state.fieldErrors ? <p className="text-xs text-destructive">{state.error}</p> : null}
    </form>
  );
}

export function ReplyToggle({ versionId, parentId }: { versionId: string; parentId: string }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
        <Reply className="size-3.5" /> Reply
      </button>
    );
  return (
    <div className="mt-2">
      <CommentForm versionId={versionId} parentId={parentId} compact autoFocus onDone={() => setOpen(false)} />
    </div>
  );
}

export function DeleteCommentButton({ commentId }: { commentId: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        if (confirm("Delete this comment?")) start(async () => void (await deleteComment(commentId)));
      }}
      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive disabled:opacity-50"
      aria-label="Delete comment"
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
    </button>
  );
}

"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, Loader2, RotateCcw, XCircle } from "lucide-react";
import { submitDecision } from "@/actions/reviews";
import type { FormState } from "@/actions/form-state";
import type { ApprovalStatus } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/primitives";
import { useFormSubmit } from "@/lib/use-form-submit";

export function DecisionForm({
  versionId,
  current,
  canDecide,
  canReopen,
}: {
  versionId: string;
  current: ApprovalStatus;
  canDecide: boolean;
  canReopen: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitDecision.bind(null, versionId), undefined);
  const [choice, setChoice] = useState<string | null>(null);
  const onSubmit = useFormSubmit(action);

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {canDecide ? (
        <>
          <label htmlFor="decision-note" className="text-sm font-medium text-map-charcoal-deep">
            Your decision
          </label>
          <Textarea
            id="decision-note"
            name="note"
            rows={3}
            placeholder="Optional for approval · required when requesting changes"
            aria-invalid={!!state?.fieldErrors?.note}
          />
          {state?.fieldErrors?.note ? <p className="text-xs text-destructive">{state.fieldErrors.note}</p> : null}
          <div className="grid gap-2">
            <Button type="submit" name="decision" value="APPROVED" variant="success" disabled={pending} onClick={() => setChoice("APPROVED")}>
              {pending && choice === "APPROVED" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              Approve
            </Button>
            <Button
              type="submit"
              name="decision"
              value="CHANGES_REQUESTED"
              variant="outline"
              className="border-red-300 text-red-800 hover:bg-red-50"
              disabled={pending}
              onClick={() => setChoice("CHANGES_REQUESTED")}
            >
              {pending && choice === "CHANGES_REQUESTED" ? <Loader2 className="animate-spin" /> : <XCircle />}
              Request changes
            </Button>
          </div>
        </>
      ) : null}
      {canReopen && current !== "PENDING_REVIEW" ? (
        <Button type="submit" name="decision" value="PENDING_REVIEW" variant="ghost" size="sm" className="w-full" disabled={pending} onClick={() => setChoice("PENDING_REVIEW")}>
          <RotateCcw /> Reopen for review
        </Button>
      ) : null}
      {state?.message ? (
        <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          {state.message}
        </p>
      ) : null}
      {state?.error && !state.fieldErrors ? <p className="text-xs text-destructive">{state.error}</p> : null}
    </form>
  );
}

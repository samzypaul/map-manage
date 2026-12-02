"use client";

import { useActionState } from "react";
import Link from "next/link";
import { FileText, Link2, Loader2, ScrollText, Send } from "lucide-react";
import type { FormState } from "@/actions/form-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Textarea } from "@/components/ui/primitives";
import { useFormSubmit } from "@/lib/use-form-submit";

type Person = { id: string; name: string; jobTitle: string | null };
export type VersionFormDefaults = {
  versionNumber: string;
  title: string;
  releaseNotes: string;
  externalUrl: string;
  abstractContent: string;
  documentUrl: string;
  reviewerIds: string[];
};

export function VersionForm({
  action,
  reviewers,
  defaults,
  submitLabel,
  cancelHref,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  reviewers: Person[];
  defaults?: Partial<VersionFormDefaults>;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const onSubmit = useFormSubmit(formAction);

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {state?.error ? (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
          {state.error}
        </p>
      ) : null}

      <Card>
        <CardContent className="grid gap-5 py-5 md:grid-cols-[180px_1fr]">
          <Field label="Version" htmlFor="versionNumber" error={fe.versionNumber} hint="e.g. v2.0">
            <Input id="versionNumber" name="versionNumber" defaultValue={defaults?.versionNumber} required aria-invalid={!!fe.versionNumber} className="font-mono" />
          </Field>
          <Field label="Version title" htmlFor="title" error={fe.title} hint="e.g. Beta Dashboard, Final Abstract">
            <Input id="title" name="title" defaultValue={defaults?.title} required aria-invalid={!!fe.title} />
          </Field>
          <Field label="Release notes / what changed" htmlFor="releaseNotes" hint="Markdown supported. Tell reviewers what to look at." className="md:col-span-2">
            <Textarea id="releaseNotes" name="releaseNotes" rows={5} defaultValue={defaults?.releaseNotes} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Artifacts</CardTitle>
          <CardDescription>Add at least one. Tools and dashboards get a launch button; abstracts render in the hub; documents open in the viewer.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <Field label="Live tool / dashboard URL" htmlFor="externalUrl" error={fe.externalUrl}>
            <div className="relative">
              <Link2 className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="externalUrl" name="externalUrl" type="text" inputMode="url" defaultValue={defaults?.externalUrl} placeholder="https://…" className="pl-9" aria-invalid={!!fe.externalUrl} />
            </div>
          </Field>
          <Field label="Document link (Google Docs, PDF, Word, SharePoint…)" htmlFor="documentUrl" error={fe.documentUrl} hint="PDFs are previewed inline. Paste a Google Docs link to sync review comments with the Doc both ways.">
            <div className="relative">
              <FileText className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="documentUrl" name="documentUrl" type="text" defaultValue={defaults?.documentUrl} placeholder="https://… or /docs/paper.pdf" className="pl-9" aria-invalid={!!fe.documentUrl} />
            </div>
          </Field>
          <Field label="Abstract (rich text)" htmlFor="abstractContent" error={fe.abstractContent} hint="Markdown: **bold**, *italic*, lists and headings are supported.">
            <div className="relative">
              <ScrollText className="absolute top-3 left-3 size-4 text-muted-foreground" />
              <Textarea id="abstractContent" name="abstractContent" rows={9} defaultValue={defaults?.abstractContent} className="pl-9" />
            </div>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Request sign off from</CardTitle>
          <CardDescription>Selected reviewers see this version under “Awaiting my review”.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 md:grid-cols-2">
          {reviewers.length === 0 ? <p className="text-sm text-muted-foreground">No reviewers or admins found.</p> : null}
          {reviewers.map((r) => (
            <label key={r.id} className="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 hover:bg-muted/50">
              <input type="checkbox" name="reviewerIds" value={r.id} defaultChecked={defaults?.reviewerIds?.includes(r.id)} className="size-4 accent-[var(--map-charcoal)]" />
              <span className="min-w-0 text-sm">
                <span className="block truncate font-medium">{r.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{r.jobTitle}</span>
              </span>
            </label>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button asChild variant="outline">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Send />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

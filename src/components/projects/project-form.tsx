"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Loader2, Save } from "lucide-react";
import type { FormState } from "@/actions/form-state";
import type { ProjectCategory, ProjectStatus } from "@/generated/prisma/enums";
import { CATEGORY, PROJECT_STATUS, enumKeys } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { Card, CardContent, Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { useFormSubmit } from "@/lib/use-form-submit";

type Person = { id: string; name: string; jobTitle: string | null };
export type ProjectFormDefaults = {
  title: string;
  summary: string;
  description: string;
  category: ProjectCategory;
  status: ProjectStatus;
  tags: string;
  leads: { userId: string; roleLabel: string }[];
};

export function ProjectForm({
  action,
  people,
  defaults,
  submitLabel,
  cancelHref,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  people: Person[];
  defaults?: ProjectFormDefaults;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [leads, setLeads] = useState<Record<string, string>>(
    Object.fromEntries((defaults?.leads ?? []).map((l) => [l.userId, l.roleLabel])),
  );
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
        <CardContent className="grid gap-5 py-5 md:grid-cols-2">
          <Field label="Project name" htmlFor="title" error={fe.title} className="md:col-span-2">
            <Input id="title" name="title" defaultValue={defaults?.title} required aria-invalid={!!fe.title} placeholder="e.g. MAP Incidence Explorer" />
          </Field>
          <Field label="One line summary" htmlFor="summary" error={fe.summary} hint="Shown on the project card and to the AI assistant." className="md:col-span-2">
            <Input id="summary" name="summary" defaultValue={defaults?.summary} required aria-invalid={!!fe.summary} />
          </Field>
          <Field label="Category" htmlFor="category" error={fe.category}>
            <NativeSelect id="category" name="category" defaultValue={defaults?.category ?? "DASHBOARD"}>
              {enumKeys(CATEGORY).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY[c].label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Overall status" htmlFor="status" error={fe.status}>
            <NativeSelect id="status" name="status" defaultValue={defaults?.status ?? "IN_DEVELOPMENT"}>
              {enumKeys(PROJECT_STATUS).map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS[s].label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Tags" htmlFor="tags" hint="Comma separated, e.g. incidence, East Africa, P. falciparum" error={fe.tags} className="md:col-span-2">
            <Input id="tags" name="tags" defaultValue={defaults?.tags} />
          </Field>
          <Field label="Description" htmlFor="description" hint="Markdown supported." error={fe.description} className="md:col-span-2">
            <Textarea id="description" name="description" rows={7} defaultValue={defaults?.description} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="py-5">
          <p className="text-sm font-medium text-map-charcoal-deep">Lead researchers &amp; developers</p>
          <p className="mb-3 text-xs text-muted-foreground">Tick the people credited on this project and give each a role label.</p>
          <div className="grid gap-2 md:grid-cols-2">
            {people.map((p) => {
              const checked = p.id in leads;
              return (
                <div key={p.id} className="flex items-center gap-3 rounded-lg border px-3 py-2">
                  <input
                    type="checkbox"
                    id={`lead_${p.id}`}
                    name="leadIds"
                    value={p.id}
                    checked={checked}
                    onChange={(e) =>
                      setLeads((l) => {
                        const n = { ...l };
                        if (e.target.checked) n[p.id] = "Lead";
                        else delete n[p.id];
                        return n;
                      })
                    }
                    className="size-4 accent-[var(--map-charcoal)]"
                  />
                  <label htmlFor={`lead_${p.id}`} className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{p.jobTitle}</span>
                  </label>
                  {checked ? (
                    <Input
                      aria-label={`Role label for ${p.name}`}
                      name={`leadLabel_${p.id}`}
                      value={leads[p.id]}
                      onChange={(e) => setLeads((l) => ({ ...l, [p.id]: e.target.value }))}
                      className="h-8 w-36"
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button asChild variant="outline">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

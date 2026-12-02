"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { createCategory, deleteCategory, updateCategory } from "@/actions/categories";
import type { FormState } from "@/actions/form-state";
import type { CategoryInfo } from "@/lib/labels";
import { CATEGORY_ICONS } from "@/components/status-badges";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { useFormSubmit } from "@/lib/use-form-submit";

function IconPicker({ name, defaultValue }: { name: string; defaultValue: string }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div role="radiogroup" aria-label="Icon" className="flex flex-wrap gap-1.5">
      <input type="hidden" name={name} value={value} />
      {Object.entries(CATEGORY_ICONS).map(([key, { icon: Icon, label }]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          aria-label={label}
          title={label}
          onClick={() => setValue(key)}
          className={cn(
            "inline-flex size-9 items-center justify-center rounded-md border text-map-charcoal hover:bg-muted",
            value === key && "border-map-gold bg-map-gold-soft ring-2 ring-map-gold/40",
          )}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}

function CategoryFields({ defaults, idPrefix, fe }: { defaults?: CategoryInfo; idPrefix: string; fe: Record<string, string> }) {
  return (
    <>
      <Field label="Name" htmlFor={`${idPrefix}label`} error={fe.label}>
        <Input id={`${idPrefix}label`} name="label" defaultValue={defaults?.label} placeholder="e.g. Dataset" required />
      </Field>
      <Field label="Plural name" htmlFor={`${idPrefix}plural`} error={fe.plural} hint="Used in menus. Leave blank to add an s.">
        <Input id={`${idPrefix}plural`} name="plural" defaultValue={defaults?.plural} placeholder="e.g. Datasets" />
      </Field>
      <Field label="Icon" className="md:col-span-2">
        <IconPicker name="icon" defaultValue={defaults?.icon ?? "folder"} />
      </Field>
    </>
  );
}

export function AddCategoryForm() {
  const ref = useRef<HTMLFormElement>(null);
  const [formKey, setFormKey] = useState(0);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await createCategory(prev, fd);
    if (res?.ok) setFormKey((k) => k + 1); // reset fields and icon picker
    return res;
  }, undefined);
  const onSubmit = useFormSubmit(action);
  return (
    <form key={formKey} ref={ref} onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
      <CategoryFields idPrefix="new-" fe={state?.fieldErrors ?? {}} />
      <div className="flex items-center gap-3 md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Plus />} Add category
        </Button>
        {state?.error && !state.fieldErrors ? <span className="text-sm text-destructive">{state.error}</span> : null}
      </div>
      {state?.message ? <p className="text-sm text-emerald-800 md:col-span-2">{state.message}</p> : null}
    </form>
  );
}

export function EditCategoryButton({ category }: { category: CategoryInfo }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await updateCategory(category.id, prev, fd);
    if (res?.ok) setOpen(false);
    return res;
  }, undefined);
  const onSubmit = useFormSubmit(action);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${category.label}`} title="Edit">
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {category.label}</DialogTitle>
          <DialogDescription>Projects in this category update straight away.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
          <CategoryFields defaults={category} idPrefix={`edit-${category.id}-`} fe={state?.fieldErrors ?? {}} />
          {state?.error && !state.fieldErrors ? <p className="text-sm text-destructive md:col-span-2">{state.error}</p> : null}
          <DialogFooter className="md:col-span-2">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <Save />} Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteCategoryButton({ id, label, projectCount }: { id: string; label: string; projectCount: number }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const inUse = projectCount > 0;
  return (
    <span className="flex items-center gap-2">
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${label}`}
        title={inUse ? "In use by projects, so it can’t be deleted" : "Delete"}
        disabled={pending || inUse}
        className="text-muted-foreground hover:text-destructive"
        onClick={() => {
          if (!confirm(`Delete the category “${label}”?`)) return;
          start(async () => {
            const res = await deleteCategory(id);
            setError(res?.error ?? null);
          });
        }}
      >
        {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
      </Button>
    </span>
  );
}

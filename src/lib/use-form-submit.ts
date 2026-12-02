"use client";

import { startTransition, type FormEvent } from "react";

/**
 * Submit a form to a `useActionState` dispatcher without React's automatic
 * form reset — so users keep what they typed when validation fails.
 * Includes the clicked submit button's name/value (e.g. Approve vs Request changes).
 */
export function useFormSubmit(dispatch: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => dispatch(fd));
  };
}

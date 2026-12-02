"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const forbidden = /permission/i.test(error.message);
  return (
    <EmptyState icon={<AlertTriangle />} title={forbidden ? "You don’t have permission to do that" : "Something went wrong"} className="mt-10">
      <p>{forbidden ? "Ask a hub admin if you need more access." : "Please try again. If it keeps happening, let the hub admin know."}</p>
      <Button onClick={reset} className="mt-4">
        Try again
      </Button>
    </EmptyState>
  );
}

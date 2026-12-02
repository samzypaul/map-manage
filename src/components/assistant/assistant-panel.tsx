"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, Loader2, SendHorizonal, Sparkles } from "lucide-react";
import type { AssistantResponse, AssistantResult } from "@/lib/assistant";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle, SheetContent } from "@/components/ui/dialog";
import { ApprovalBadge, CategoryBadge, TaskStatusBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/primitives";
import { cn, formatDate, safeUrl } from "@/lib/utils";

type Turn = { id: number; question: string; response?: AssistantResponse; error?: string };

const SUGGESTIONS = [
  "Which papers are waiting for my approval?",
  "Show me the latest malaria incidence dashboard for East Africa",
  "Anything on An. stephensi?",
  "Which versions had changes requested?",
  "What are my open tasks?",
];

function ResultCard({ r, onNavigate }: { r: AssistantResult; onNavigate: () => void }) {
  if (r.kind === "task") {
    const overdue = new Date(r.dueDate) < new Date() && r.status !== "DONE";
    return (
      <Link href={r.href} onClick={onNavigate} className="block rounded-lg border bg-card p-3 hover:border-map-gold hover:bg-map-gold-soft/30">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium">{r.title}</p>
          <TaskStatusBadge status={r.status} />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {r.projectTitle ? `${r.projectTitle} · ${r.versionNumber}` : "General task"}
        </p>
        <p className={cn("mt-1 flex items-center gap-1 text-xs", overdue ? "font-medium text-red-700" : "text-muted-foreground")}>
          <CalendarClock className="size-3.5" /> Due {formatDate(r.dueDate)}
          {overdue ? " · overdue" : ""}
        </p>
      </Link>
    );
  }
  const tool = safeUrl(r.externalUrl);
  return (
    <div className="rounded-lg border bg-card p-3">
      <Link href={r.href} onClick={onNavigate} className="group block">
        <p className="text-sm font-semibold text-map-charcoal-deep group-hover:underline group-hover:decoration-map-gold group-hover:decoration-2">
          {r.projectTitle}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          <span className="font-mono">{r.versionNumber}</span>: {r.versionTitle} · {formatDate(r.createdAt)}
        </p>
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <CategoryBadge category={r.category} />
        <ApprovalBadge status={r.approvalStatus} />
        {r.isLatest ? <Badge variant="gold">Latest</Badge> : null}
        {r.assignedToYou && r.approvalStatus === "PENDING_REVIEW" ? <Badge variant="default">Assigned to you</Badge> : null}
      </div>
      <div className="mt-3 flex gap-2">
        <Button asChild size="sm" variant="outline">
          <Link href={r.href} onClick={onNavigate}>
            Open version
          </Link>
        </Button>
        {tool ? (
          <Button asChild size="sm" variant="gold">
            <a href={tool} target="_blank" rel="noopener noreferrer">
              Launch tool <ArrowUpRight />
            </a>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function AssistantLauncher() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  async function ask(question: string) {
    const q = question.trim();
    if (q.length < 2 || pending) return;
    const id = Date.now();
    setTurns((t) => [...t, { id, question: q }]);
    setInput("");
    setPending(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, response: data as AssistantResponse } : x)));
    } catch (e) {
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, error: (e as Error).message } : x)));
    } finally {
      setPending(false);
      inputRef.current?.focus();
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="gold" onClick={() => setOpen(true)} className="gap-2" aria-keyshortcuts="Control+J Meta+J">
        <Sparkles />
        <span className="hidden sm:inline">Ask MAP Assistant</span>
      </Button>
      <SheetContent className="sm:max-w-lg">
        <div className="border-b px-5 py-4 pr-12">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="inline-flex size-7 items-center justify-center rounded-md bg-map-gold text-map-charcoal-deep">
              <Sparkles className="size-4" />
            </span>
            MAP Assistant
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs">
            Ask in plain English. Answers link straight to the project version. <kbd className="rounded border px-1 font-mono">Ctrl/⌘ J</kbd>
          </DialogDescription>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {turns.length === 0 ? (
            <div>
              <p className="text-sm text-muted-foreground">Try one of these:</p>
              <div className="mt-3 flex flex-col gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => void ask(s)}
                    className="rounded-lg border bg-muted/40 px-3 py-2 text-left text-sm hover:border-map-gold hover:bg-map-gold-soft/40"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {turns.map((t) => (
            <div key={t.id} className="space-y-3">
              <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-map-charcoal px-3.5 py-2 text-sm text-white">{t.question}</div>
              {t.error ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">{t.error}</p>
              ) : t.response ? (
                <div className="space-y-2">
                  <p className="text-sm leading-6">{t.response.answer}</p>
                  {t.response.results.map((r) => (
                    <ResultCard key={r.id} r={r} onNavigate={() => setOpen(false)} />
                  ))}
                  <p className="text-[11px] text-muted-foreground">
                    {t.response.mode === "ai" ? "AI answer · links come from the hub database" : "Keyword & intent search over the hub database"}
                  </p>
                </div>
              ) : (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Searching projects…
                </p>
              )}
            </div>
          ))}
        </div>

        <form
          className="border-t p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
        >
          <div className="flex items-end gap-2 rounded-xl border bg-card p-2 focus-within:border-map-gold">
            <label htmlFor="assistant-input" className="sr-only">
              Ask the MAP Assistant
            </label>
            <textarea
              ref={inputRef}
              id="assistant-input"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void ask(input);
                }
              }}
              placeholder="e.g. Which abstracts still need sign off?"
              className="max-h-32 flex-1 resize-none bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
            />
            <Button type="submit" size="icon-sm" disabled={pending || input.trim().length < 2} aria-label="Send">
              {pending ? <Loader2 className="animate-spin" /> : <SendHorizonal />}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Dialog>
  );
}

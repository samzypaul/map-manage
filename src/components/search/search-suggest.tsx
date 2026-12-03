"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, FolderOpen, Layers, Loader2, Search, Tag, UserRound } from "lucide-react";
import type { Suggestion } from "@/app/api/search/suggest/route";
import { cn } from "@/lib/utils";

const ICON: Record<Suggestion["kind"], React.ComponentType<{ className?: string }>> = {
  project: FolderOpen,
  version: FileText,
  category: Layers,
  tag: Tag,
  person: UserRound,
};
const KIND_LABEL: Record<Suggestion["kind"], string> = {
  project: "Project",
  version: "Version",
  category: "Type",
  tag: "Tag",
  person: "Person",
};

/**
 * Search box that shows matching projects, versions, types, tags and people
 * from the database as you type. Pressing Enter without picking a suggestion
 * calls `onSearch` with the typed text.
 */
export function SearchSuggest({
  defaultValue = "",
  placeholder,
  ariaLabel,
  onSearch,
  inputClassName,
  className,
  id,
}: {
  defaultValue?: string;
  placeholder?: string;
  ariaLabel: string;
  onSearch: (q: string) => void;
  inputClassName?: string;
  className?: string;
  id?: string;
}) {
  const router = useRouter();
  const listId = useId();
  const boxRef = useRef<HTMLFormElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);

  // Debounced fetch of suggestions.
  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) {
      setItems([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const data = res.ok ? ((await res.json()) as { suggestions: Suggestion[] }) : { suggestions: [] };
        setItems(data.suggestions);
        setActive(-1);
      } catch {
        /* aborted or offline: keep previous list */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value]);

  // Close when clicking outside.
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  function pick(s: Suggestion) {
    setOpen(false);
    router.push(s.href);
  }

  const showList = open && value.trim().length >= 2 && (items.length > 0 || !loading);

  return (
    <form
      ref={boxRef}
      role="search"
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (open && active >= 0 && items[active]) return pick(items[active]);
        setOpen(false);
        onSearch(value.trim());
      }}
    >
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        id={id}
        name="q"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && items.length) {
            e.preventDefault();
            setOpen(true);
            setActive((i) => (i + 1) % items.length);
          } else if (e.key === "ArrowUp" && items.length) {
            e.preventDefault();
            setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
          } else if (e.key === "Escape") {
            setOpen(false);
            setActive(-1);
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className={cn("w-full pr-8 pl-9", inputClassName)}
      />
      {loading ? (
        <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
      ) : null}

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full right-0 left-0 z-50 mt-1 max-h-96 overflow-y-auto rounded-lg border bg-card p-1 shadow-lg"
        >
          {items.length === 0 ? (
            <li className="px-3 py-2 text-sm text-muted-foreground">No matches. Press Enter to search all text.</li>
          ) : (
            items.map((s, i) => {
              const Icon = ICON[s.kind];
              return (
                <li
                  key={`${s.kind}-${s.href}-${i}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(s);
                  }}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm",
                    i === active ? "bg-muted" : "hover:bg-muted/60",
                  )}
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{s.label}</span>
                    {s.detail ? <span className="block truncate text-xs text-muted-foreground">{s.detail}</span> : null}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{KIND_LABEL[s.kind]}</span>
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </form>
  );
}

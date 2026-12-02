import { generateText, Output } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import { db } from "@/lib/db";
import { can, type Viewer } from "@/lib/permissions";
import { APPROVAL, CATEGORY_SELECT, TASK_STATUS, type CategoryInfo } from "@/lib/labels";
import { formatDate } from "@/lib/utils";
import type { ApprovalStatus, ProjectStatus, TaskStatus } from "@/generated/prisma/enums";

/* ── Public types (shared with the client panel) ───────────────────────── */

export type AssistantVersionResult = {
  kind: "version";
  id: string;
  href: string;
  projectTitle: string;
  versionNumber: string;
  versionTitle: string;
  category: CategoryInfo;
  approvalStatus: ApprovalStatus;
  externalUrl: string | null;
  isLatest: boolean;
  assignedToYou: boolean;
  createdAt: string;
};
export type AssistantTaskResult = {
  kind: "task";
  id: string;
  href: string;
  title: string;
  status: TaskStatus;
  dueDate: string;
  /** Null for general tasks that aren't tied to a project version */
  projectTitle: string | null;
  versionNumber: string | null;
};
export type AssistantResult = AssistantVersionResult | AssistantTaskResult;
export type AssistantResponse = {
  answer: string;
  results: AssistantResult[];
  mode: "ai" | "search";
};

/* ── Catalogue ─────────────────────────────────────────────────────────── */

type CatalogEntry = AssistantVersionResult & {
  projectStatus: ProjectStatus;
  tags: string[];
  summary: string;
  haystack: { title: string; tags: string; version: string; summary: string; body: string };
};

async function loadCatalog(viewer: Viewer): Promise<CatalogEntry[]> {
  const projects = await db.project.findMany({
    include: {
      category: { select: CATEGORY_SELECT },
      tags: true,
      versions: {
        orderBy: { createdAt: "desc" },
        include: { reviewers: { select: { userId: true } } },
      },
    },
  });
  const entries: CatalogEntry[] = [];
  for (const p of projects) {
    p.versions.forEach((v, i) => {
      const tags = p.tags.map((t) => t.name);
      entries.push({
        kind: "version",
        id: v.id,
        href: `/projects/${p.id}/versions/${v.id}`,
        projectTitle: p.title,
        versionNumber: v.versionNumber,
        versionTitle: v.title,
        category: p.category,
        approvalStatus: v.approvalStatus,
        externalUrl: v.externalUrl,
        isLatest: i === 0,
        assignedToYou: v.reviewers.some((r) => r.userId === viewer.id),
        createdAt: v.createdAt.toISOString(),
        projectStatus: p.status,
        tags,
        summary: p.summary,
        haystack: {
          title: p.title.toLowerCase(),
          tags: tags.join(" | ").toLowerCase(),
          version: `${v.versionNumber} ${v.title}`.toLowerCase(),
          summary: `${p.summary} ${p.category.label} ${p.category.plural}`.toLowerCase(),
          body: `${p.description} ${v.releaseNotes ?? ""} ${v.abstractContent ?? ""}`.toLowerCase(),
        },
      });
    });
  }
  return entries;
}

/* ── Keyword + intent search (always available, no API key needed) ─────── */

const STOP = new Set(
  "a an the and or of for to in on at by with from is are was be me my i we our us show find get give list see open which what where who whose that this these those any all latest newest recent most current please can could would you about version versions project projects one malaria map atlas show me".split(
    " ",
  ),
);
const INTENT_WORDS =
  /\b(pending|awaiting|await|waiting|sign-?off|signoff|approval|approve|approved|review|reviews|reviewing|changes|requested|revision|revisions|rejected|live|dashboards?|papers?|manuscripts?|publications?|articles?|abstracts?|geospatial|tools?|tasks?|assigned|due|overdue)\b/g;

type Intent = {
  approval?: ApprovalStatus;
  mine: boolean;
  /** Category slug */
  category?: string;
  latest: boolean;
  live: boolean;
  tasks: boolean;
  overdue: boolean;
  tokens: string[];
  phrases: string[];
};

/** Extra words that point at the built in categories. */
const CATEGORY_SYNONYMS: Record<string, RegExp> = {
  dashboard: /\bdashboards?\b/,
  "research-paper": /\b(papers?|manuscripts?|publications?|articles?)\b/,
  abstract: /\babstracts?\b/,
  "geospatial-tool": /\bgeospatial\b|\bmap(ping)? tools?\b|\bsurfaces?\b/,
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function parseIntent(raw: string, categories: CategoryInfo[]): Intent {
  const q = raw.toLowerCase();
  const intent: Intent = {
    mine: /\b(my|me|i|mine)\b/.test(q),
    latest: /\b(latest|newest|most recent|current)\b/.test(q),
    live: /\blive\b/.test(q),
    tasks: /\b(task|tasks|assigned to me|working on|to-?do)\b/.test(q),
    overdue: /\b(overdue|late|behind)\b/.test(q),
    tokens: [],
    phrases: [],
  };
  if (/\bchanges? requested\b|\brevisions?\b|\brejected\b|\brequest(ed)? changes\b/.test(q)) intent.approval = "CHANGES_REQUESTED";
  else if (/\bapproved\b|\bsigned off\b/.test(q)) intent.approval = "APPROVED";
  else if (/\b(pending|await|awaiting|waiting|sign-?off|approval|approve|to review|need(s)? (my )?review|for review|review queue)\b/.test(q))
    intent.approval = "PENDING_REVIEW";

  for (const c of categories) {
    const names = new RegExp(`\\b(${escapeRe(c.label.toLowerCase())}|${escapeRe(c.plural.toLowerCase())})\\b`);
    if (names.test(q) || CATEGORY_SYNONYMS[c.slug]?.test(q)) {
      intent.category = c.slug;
      break;
    }
  }

  // multi-word phrases worth matching as a unit (regions, species…)
  for (const m of q.matchAll(/\b(east|west|southern|northern|central|sub-saharan)\s+africa\b|\basia[- ]pacific\b|\ban\.?\s*stephensi\b|\bp\.?\s*(falciparum|vivax)\b/g)) {
    intent.phrases.push(m[0].replace(/\s+/g, " "));
  }
  intent.tokens = q
    .replace(INTENT_WORDS, " ")
    .replace(/[^a-z0-9.\- ]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.\-]+|[.\-]+$/g, ""))
    .filter((t) => t.length > 1 && !STOP.has(t));
  return intent;
}

function score(e: CatalogEntry, intent: Intent) {
  let s = 0;
  const h = e.haystack;
  for (const p of intent.phrases) {
    const norm = p.replace(/[.]/g, "");
    const all = `${h.title} ${h.tags} ${h.summary}`.replace(/[.]/g, "");
    if (all.includes(norm)) s += 5;
    else if (h.body.replace(/[.]/g, "").includes(norm)) s += 2;
  }
  for (const t of intent.tokens) {
    const stem = t.length > 4 ? t.replace(/(es|s)$/, "") : t;
    if (h.title.includes(stem)) s += 3;
    if (h.tags.includes(stem)) s += 3;
    if (h.version.includes(stem)) s += 2;
    if (h.summary.includes(stem)) s += 1;
    if (h.body.includes(stem)) s += 0.5;
  }
  return s;
}

function keywordSearch(catalog: CatalogEntry[], intent: Intent, viewer: Viewer) {
  let pool = catalog;
  if (intent.category) pool = pool.filter((e) => e.category.slug === intent.category);
  if (intent.live) pool = pool.filter((e) => e.projectStatus === "LIVE");
  if (intent.approval) pool = pool.filter((e) => e.approvalStatus === intent.approval);
  if (intent.approval === "PENDING_REVIEW" && intent.mine && viewer.role !== "MEMBER") {
    const mine = pool.filter((e) => e.assignedToYou);
    if (mine.length) pool = mine;
  }
  if (!intent.approval) pool = pool.filter((e) => e.projectStatus !== "ARCHIVED" || intent.tokens.includes("archived"));

  const hasTerms = intent.tokens.length > 0 || intent.phrases.length > 0;
  let scored = pool.map((e) => ({ e, s: hasTerms ? score(e, intent) : 1 }));
  if (hasTerms) {
    scored = scored.filter((x) => x.s > 0);
    // keep only results reasonably close to the best match
    const top = Math.max(0, ...scored.map((x) => x.s));
    scored = scored.filter((x) => x.s >= top * 0.45);
  }

  // Unless asking about a review state, show one (best/latest) version per project.
  if (!intent.approval || intent.latest) {
    const best = new Map<string, { e: CatalogEntry; s: number }>();
    for (const x of scored) {
      const key = x.e.projectTitle;
      const cur = best.get(key);
      if (!cur) {
        best.set(key, x);
        continue;
      }
      const newer = x.e.isLatest && !cur.e.isLatest;
      const prefer = intent.latest
        ? newer || (x.e.isLatest === cur.e.isLatest && x.s > cur.s)
        : x.s > cur.s || (x.s === cur.s && newer);
      if (prefer) best.set(key, x);
    }
    scored = [...best.values()];
  }
  scored.sort((a, b) => b.s - a.s || +new Date(b.e.createdAt) - +new Date(a.e.createdAt));
  return scored.slice(0, 8).map((x) => x.e);
}

async function taskSearch(viewer: Viewer, intent: Intent): Promise<AssistantTaskResult[]> {
  const tasks = await db.task.findMany({
    where: {
      OR: [{ assigneeId: viewer.id }, { collaborators: { some: { userId: viewer.id } } }],
      status: { not: "DONE" },
      ...(intent.overdue ? { dueDate: { lt: new Date() } } : {}),
    },
    orderBy: { dueDate: "asc" },
    take: 10,
    include: { version: { include: { project: true } } },
  });
  return tasks.map((t) => ({
    kind: "task",
    id: t.id,
    href: t.version ? `/projects/${t.version.projectId}/versions/${t.version.id}?tab=tasks` : "/tasks",
    title: t.title,
    status: t.status,
    dueDate: t.dueDate.toISOString(),
    projectTitle: t.version?.project.title ?? null,
    versionNumber: t.version?.versionNumber ?? null,
  }));
}

function strip(e: CatalogEntry): AssistantVersionResult {
  const { kind, id, href, projectTitle, versionNumber, versionTitle, category, approvalStatus, externalUrl, isLatest, assignedToYou, createdAt } = e;
  return { kind, id, href, projectTitle, versionNumber, versionTitle, category, approvalStatus, externalUrl, isLatest, assignedToYou, createdAt };
}

function describe(intent: Intent, n: number, viewer: Viewer, withTools: boolean, categories: CategoryInfo[]) {
  const cat = intent.category ? categories.find((c) => c.slug === intent.category) : undefined;
  if (n === 0) return "I couldn't find anything matching that. Try a project name, a tag (e.g. “vectors”, “East Africa”) or a type such as “dashboards”.";
  const what = cat
    ? (n === 1 ? cat.label : cat.plural).toLowerCase()
    : n === 1
      ? "match"
      : "matches";
  const status = intent.approval ? ` with status “${APPROVAL[intent.approval].label.toLowerCase()}”` : "";
  const mine = intent.approval === "PENDING_REVIEW" && intent.mine && viewer.role !== "MEMBER" ? (n === 1 ? " that is assigned to you" : " that are assigned to you") : "";
  return `Found ${n} ${what}${status}${mine}. Open a result to review it${withTools ? ", or launch the tool directly" : ""}.`;
}

/* ── Optional LLM layer ────────────────────────────────────────────────── */

function getModel() {
  if (process.env.ANTHROPIC_API_KEY) return anthropic(process.env.ANTHROPIC_MODEL || "claude-haiku-5-5");
  if (process.env.OPENAI_API_KEY) return openai(process.env.OPENAI_MODEL || "gpt-4.1-mini");
  return null;
}

const llmSchema = z.object({
  answer: z.string().describe("Short, direct answer for a busy senior manager (1 to 3 sentences). No URLs."),
  versionIds: z.array(z.string()).describe("IDs of the most relevant catalogue versions, best first. Max 8."),
});

async function llmAnswer(query: string, catalog: CatalogEntry[], viewer: Viewer, shortlist: CatalogEntry[]) {
  const model = getModel();
  if (!model) return null;
  const lines = catalog.map((e) =>
    [
      `id=${e.id}`,
      `project="${e.projectTitle}"`,
      `type=${e.category.label}`,
      `project_status=${e.projectStatus}`,
      `version=${e.versionNumber} "${e.versionTitle}"`,
      `latest=${e.isLatest ? "yes" : "no"}`,
      `approval=${APPROVAL[e.approvalStatus].label}`,
      `assigned_to_user_for_review=${e.assignedToYou ? "yes" : "no"}`,
      `released=${formatDate(e.createdAt)}`,
      `has_tool_link=${e.externalUrl ? "yes" : "no"}`,
      `tags=${e.tags.join(", ")}`,
      `summary="${e.summary}"`,
    ].join(" · "),
  );
  const { output } = await generateText({
    model,
    instructions:
      "You are the MAP Assistant inside the Malaria Atlas Project's internal Project & Review Hub. " +
      "Help staff and senior management find project versions (dashboards, geospatial tools, research papers, abstracts and other types). " +
      "Use ONLY the catalogue provided; never invent projects, versions or figures. " +
      "Prefer the latest version of a project unless the user asks otherwise. " +
      "'Waiting for my approval' means approval=Pending review AND assigned_to_user_for_review=yes (if none are assigned, list all pending). " +
      "If nothing matches, return an empty list and say so briefly.",
    prompt:
      `Today: ${formatDate(new Date())}. User: ${viewer.name} (role: ${viewer.role}).\n` +
      `Keyword prefilter suggested these ids: ${shortlist.map((s) => s.id).join(", ") || "none"}.\n\n` +
      `CATALOGUE (${catalog.length} versions):\n${lines.join("\n")}\n\nQUESTION: ${query}`,
    output: Output.object({ schema: llmSchema }),
    maxRetries: 1,
  });
  return output;
}

/* ── Entry point ───────────────────────────────────────────────────────── */

export async function runAssistant(query: string, viewer: Viewer): Promise<AssistantResponse> {
  const categories = await db.category.findMany({ select: CATEGORY_SELECT });
  const intent = parseIntent(query, categories);

  if (intent.tasks && can.viewTasks(viewer)) {
    const tasks = await taskSearch(viewer, intent);
    const answer = tasks.length
      ? `You have ${tasks.length} open task${tasks.length === 1 ? "" : "s"}${intent.overdue ? " past their due date" : ""}. Earliest due: “${tasks[0].title}” (${formatDate(tasks[0].dueDate)}, ${TASK_STATUS[tasks[0].status].label.toLowerCase()}).`
      : `You have no open tasks${intent.overdue ? " that are overdue" : ""}.`;
    return { answer, results: tasks, mode: "search" };
  }

  const catalog = await loadCatalog(viewer);
  const shortlist = keywordSearch(catalog, intent, viewer);

  try {
    const ai = await llmAnswer(query, catalog, viewer, shortlist);
    if (ai) {
      const byId = new Map(catalog.map((e) => [e.id, e]));
      const results = ai.versionIds.map((id) => byId.get(id)).filter((e): e is CatalogEntry => !!e).slice(0, 8);
      return { answer: ai.answer, results: results.map(strip), mode: "ai" };
    }
  } catch (err) {
    console.error("[assistant] LLM call failed, falling back to keyword search:", err);
  }

  return {
    answer: describe(intent, shortlist.length, viewer, shortlist.some((e) => !!e.externalUrl), categories),
    results: shortlist.map(strip),
    mode: "search",
  };
}

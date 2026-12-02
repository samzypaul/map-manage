# MAP Project & Review Hub

Internal portal for the **Malaria Atlas Project (MAP)**: one link where senior management and researchers can find every tool, dashboard, research paper and abstract, open the right version, leave feedback, sign off, and see who is working on what.

![Malaria Atlas Project logo](public/map-logo.png)

---

## What's inside

| Area | What it does |
| --- | --- |
| **Overview** (`/`) | Personal landing page: what's waiting for your sign-off, recently updated projects (with one-click *Launch*), your next tasks, latest feedback. |
| **Projects directory** (`/projects`) | Grid or list of all projects. Search plus filters for type (Dashboard, Geospatial tool, Research paper, Abstract), project status, latest review status and tag. |
| **Project detail** (`/projects/[id]`) | Overview, team and lead researchers, tags, and the full **version history** (newest first) with approval status, artifacts, comment and task counts. Also works with the slug, e.g. `/projects/map-incidence-explorer`. |
| **Version workspace** (`/projects/[id]/versions/[versionId]`) | **Artifact & access** tab: launch the tool, copy its link, try an inline preview, read or download the abstract, view the PDF. **Review & recommendations** tab: threaded comments, flagged recommendations, replies. **Tasks & timeline** tab (admins and full-access members only): milestones, a Gantt-style timeline, a task table and "who's working on what". A **Sign-off** panel shows requested reviewers, Approve / Request changes, and a full audit trail. |
| **Reviews** (`/reviews`) | Review queue: *Assigned to me*, *All pending* (oldest first, with days waiting) and *Recently decided*. |
| **My tasks** (`/tasks`) | Your open tasks grouped by Overdue, Next 7 days and Later, with inline status updates. Switch to *Whole team* to see everyone's. |
| **MAP Assistant** | Top-bar button or `Ctrl/⌘ + J`. Ask in plain English, e.g. *"Which papers are waiting for my approval?"* or *"Show me the latest incidence dashboard for East Africa"*. Answers come back as clickable version cards with *Open version* and *Launch tool* buttons. |
| **Admin** | Create and edit projects, publish versions and request sign-off from named reviewers, manage tasks and milestones, and manage users and roles (`/admin/users`). |

### Roles (RBAC)

| | Admin (account owner) | Full access (researchers/devs) | Senior reviewer (management) |
|---|:-:|:-:|:-:|
| Browse projects and versions, launch tools, read and download abstracts | ✅ | ✅ | ✅ |
| Comment, recommend, reply | ✅ | ✅ | ✅ |
| **Approve / Request changes** | ✅ | — | ✅ |
| Re-open a decided version for review | ✅ | — | — |
| See task boards, milestones and timeline | ✅ | ✅ | — |
| Update status of **own** tasks | ✅ | ✅ | — |
| Create, edit and assign tasks and milestones | ✅ | — | — |
| Create and edit projects, publish versions, request reviewers | ✅ | — | — |
| Manage users and roles | ✅ | — | — |

Permissions live in one file, `src/lib/permissions.ts`. They are used to hide UI **and** enforced again inside every server action. Roles are re-read from the database on every request, so a role change applies immediately. To give a reviewer full access, change their role to *Full access* in **Users & roles**.

---

## Tech stack

- **Next.js 16** (App Router, Server Components, Server Actions) + **React 19** + **TypeScript**
- **Tailwind CSS v4** + shadcn/ui-style components on Radix primitives (`src/components/ui`)
- **PostgreSQL** + **Prisma ORM 7** (`prisma/schema.prisma`, `@prisma/adapter-pg`)
- **Auth.js (NextAuth v5)**: email and password out of the box, ready for SSO
- **Vercel AI SDK**: optional LLM layer for the assistant (Anthropic or OpenAI)

## Branding

The logo is the official MAP logo extracted from `MAP_Logo.docx` (`public/map-logo.png`). The favicon is its gold Africa panel. The colour theme is sampled from that logo:

| Token | Hex | Use |
|---|---|---|
| `--map-charcoal` | `#383838` | wordmark colour; primary buttons, headings |
| `--map-stone` | `#9E9C97` | Americas panel; secondary accents, icons |
| `--map-gold` | `#EBBC40` | Africa panel; key actions (Launch, Ask assistant), active nav, focus ring |
| backgrounds | `#F7F6F3` / `#FFFFFF` | clean warm-white surfaces |

Approval, task and milestone statuses use separate high-contrast colours, always paired with an icon or text. If MAP has an official brand guide with extra colours, change the variables at the top of `src/app/globals.css`. Everything else uses those tokens.

---

## Getting started

**Requirements:** Node.js 20.9+ and PostgreSQL 14+.

```bash
# 1. Install (also generates the Prisma client)
npm install

# 2. Configure
cp .env.example .env
#    → set DATABASE_URL
#    → set AUTH_SECRET  (npx auth secret   or   openssl rand -base64 32)

# 3. Create tables and load the sample MAP data
npm run db:migrate
npm run db:seed

# 4. Run
npm run dev        # http://localhost:3000
```

Quick local Postgres with Docker:

```bash
docker run -d --name map-hub-db -e POSTGRES_USER=maphub -e POSTGRES_PASSWORD=maphub \
  -e POSTGRES_DB=maphub -p 5432:5432 postgres:16
```

### Starter accounts (seed data)

`npm run db:seed` creates starter user accounts only. No projects are seeded, so add projects through the UI. Sign in with either the **username** or the **email**. The starter password is **`MapHub2026!`**.

| Role | Username | Email |
|---|---|---|
| Admin (account owner) | `admin` | `admin@map-hub.test` |
| Full access researcher | `researcher` | `researcher@map-hub.test` |
| Senior reviewer | `reviewer` | `reviewer@map-hub.test` |

There are five more fictional people (see `prisma/seed.ts`). Change their passwords or deactivate them before real use.

### AI assistant

Without an API key, the assistant uses built-in **intent and keyword search** over the database. It understands things like "waiting for my approval", "changes requested", "latest", "dashboards", "papers", "my tasks" and "overdue", plus regions and species tags.

For natural-language answers, set **one** of these in `.env`:

```bash
ANTHROPIC_API_KEY=...        # optional: ANTHROPIC_MODEL (default claude-haiku-5-5)
OPENAI_API_KEY=...           # optional: OPENAI_MODEL
```

The model only sees a compact catalogue of projects and versions from your database, and can only return IDs from it. Every link in an answer is real. If the model call fails, the assistant falls back to keyword search. See `src/lib/assistant.ts`.

---

## Data model

```mermaid
erDiagram
  User ||--o{ Project : owns
  User ||--o{ ProjectLead : "credited on"
  Project ||--o{ ProjectLead : has
  Project }o--o{ Tag : tagged
  Project ||--o{ ProjectVersion : has
  ProjectVersion ||--o{ VersionReviewer : "sign-off requested from"
  User ||--o{ VersionReviewer : reviews
  ProjectVersion ||--o{ ReviewComment : has
  ReviewComment ||--o{ ReviewComment : replies
  User ||--o{ ReviewComment : writes
  ProjectVersion ||--o{ Milestone : has
  ProjectVersion ||--o{ Task : has
  Milestone ||--o{ Task : groups
  User ||--o{ Task : "assigned / created"
```

- `ProjectVersion.approvalStatus` (`PENDING_REVIEW`, `APPROVED`, `CHANGES_REQUESTED`) plus `decidedBy` and `decidedAt` hold the current sign-off. The **latest decision wins**.
- Every decision is also written as a `ReviewComment` of type `APPROVAL` or `REVISION_REQUEST`. These form the audit trail and cannot be deleted.
- `Task` has title, description, assignee, creator, status (`TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`), start date, due date and optional milestone.

## Project structure

```
prisma/              schema.prisma, migrations/, seed.ts
public/              map-logo.png, docs/ (sample PDFs)
src/
  auth.ts            Auth.js config (add SSO providers here)
  proxy.ts           redirects signed-out visitors to /login
  actions/           server actions: projects, reviews, tasks, users, auth
  app/
    login/           sign-in page
    (app)/           authenticated shell: sidebar + top bar + assistant
      page.tsx       overview
      projects/      directory, detail, version workspace, admin forms
      reviews/ tasks/ admin/users/
    api/assistant    assistant endpoint
    api/versions/[id]/abstract   abstract download (.md)
  components/        ui/ primitives, layout/, projects/, versions/, tasks/, assistant/
  lib/               db, session (data-access layer), permissions, queries, labels, assistant
```

## Deployment notes

- Run `npm run build`, then run `npm run db:migrate` against the production database before `npm start`. It works on Vercel, Azure App Service, a VM or a container.
- Set `AUTH_SECRET`, `DATABASE_URL`, and `AUTH_TRUST_HOST=true` behind a proxy. Deactivate the starter users or rotate their passwords.
- **SSO:** add `MicrosoftEntraID` or `Google` from `next-auth/providers/*` in `src/auth.ts`, and map the signed-in email to a `User` row. Roles stay managed in the hub.
- **Documents:** versions store a document **link** (SharePoint, OneDrive, Google Drive, or a `/docs/...` file). PDFs preview inline. For direct uploads, add an upload route that writes to S3 or Azure Blob and saves the resulting URL.

## Suggested next steps

1. Email or Teams notifications when a reviewer is assigned or a decision is made.
2. File uploads for documents (S3 or Azure Blob).
3. Per-project access restrictions if some work should be visible only to certain people.
4. Kanban drag-and-drop for tasks, and dependency arrows on the timeline.

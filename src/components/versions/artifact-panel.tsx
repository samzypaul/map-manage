import { ArrowUpRight, Download, ExternalLink, FileText, Globe, NotebookText, ScrollText } from "lucide-react";
import type { VersionWorkspace } from "@/lib/queries";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState } from "@/components/ui/primitives";
import { formatDate, hostLabel, safeUrl } from "@/lib/utils";
import { CopyLinkButton, InlinePreview } from "./artifact-client";

export function ArtifactPanel({ v }: { v: VersionWorkspace }) {
  const tool = safeUrl(v.externalUrl);
  const doc = safeUrl(v.documentUrl);
  const isPdf = !!doc && /\.pdf($|\?|#)/i.test(doc);

  return (
    <div className="space-y-6">
      {tool ? (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-4 border-b bg-gradient-to-r from-map-charcoal to-[#4a4a48] p-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-map-gold text-map-charcoal-deep">
                <Globe className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium tracking-wide text-white/70 uppercase">Live tool · {v.versionNumber}</p>
                <p className="truncate text-lg font-semibold">{v.project.title}</p>
                <p className="truncate font-mono text-xs text-white/70">{hostLabel(tool)}</p>
              </div>
            </div>
            <Button asChild variant="gold" size="lg" className="shrink-0">
              <a href={tool} target="_blank" rel="noopener noreferrer">
                Launch tool <ArrowUpRight />
              </a>
            </Button>
          </div>
          <CardContent className="space-y-4">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">Version</dt>
                <dd className="font-medium">
                  {v.versionNumber}: {v.title}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Released</dt>
                <dd className="font-medium">{formatDate(v.createdAt)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Address</dt>
                <dd className="truncate font-mono text-xs leading-5">{tool}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap items-center gap-2">
              <CopyLinkButton url={tool} label="Copy tool link" />
              <InlinePreview url={tool} title={v.project.title} />
            </div>
          </CardContent>
        </Card>
      ) : null}

      {v.abstractContent ? (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ScrollText className="size-4 text-map-stone" /> Abstract
              </CardTitle>
              <CardDescription>
                {v.project.title} · {v.versionNumber}
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/versions/${v.id}/abstract`} download>
                <Download /> Download
              </a>
            </Button>
          </CardHeader>
          <CardContent>
            <article className="mx-auto max-w-3xl">
              <Markdown>{v.abstractContent}</Markdown>
            </article>
          </CardContent>
        </Card>
      ) : null}

      {doc ? (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2">
                <FileText className="size-4 text-map-stone" /> Document
              </CardTitle>
              <CardDescription className="truncate">{doc.split("/").pop()}</CardDescription>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button asChild variant="outline" size="sm">
                <a href={doc} download>
                  <Download /> Download
                </a>
              </Button>
              <Button asChild size="sm">
                <a href={doc} target="_blank" rel="noopener noreferrer">
                  Open <ExternalLink />
                </a>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isPdf ? (
              <iframe src={`${doc}#view=FitH`} title={`Document for ${v.project.title} ${v.versionNumber}`} className="h-[720px] w-full rounded-lg border bg-muted" />
            ) : (
              <p className="text-sm text-muted-foreground">This document type can’t be previewed here. Use Open or Download.</p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {v.releaseNotes ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <NotebookText className="size-4 text-map-stone" /> What’s in this version
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-1">
            <Markdown>{v.releaseNotes}</Markdown>
          </CardContent>
        </Card>
      ) : null}

      {!tool && !v.abstractContent && !doc ? (
        <EmptyState icon={<FileText />} title="No artifacts attached">
          An admin can edit this version to add a tool link, abstract or document.
        </EmptyState>
      ) : null}
    </div>
  );
}

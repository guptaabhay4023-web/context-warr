import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Sparkles } from "lucide-react";
import * as z from "zod";
import { PageHeader } from "@/components/app-shell";
import { DecisionBadge, DocumentCard } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { getSavedCaseFn } from "@/lib/context-war.functions";
import type { DocAnalysis } from "@/lib/engine/types";
import { useLastAnalysis } from "@/lib/last-analysis";

const FILTERS: Array<{ key: string; label: string; match: (doc: DocAnalysis) => boolean }> = [
  { key: "all", label: "All documents", match: () => true },
  { key: "official", label: "Official policies", match: (doc) => doc.category === "official_policy" },
  { key: "records", label: "Student records", match: (doc) => doc.category === "student_record" },
  { key: "corrections", label: "Corrections", match: (doc) => doc.category === "correction" },
  { key: "drafts", label: "Drafts", match: (doc) => doc.category === "draft" },
  { key: "unofficial", label: "Unofficial messages", match: (doc) => doc.category === "unofficial" },
  { key: "evidence", label: "Selected evidence", match: (doc) => doc.selected },
  { key: "irrelevant", label: "Irrelevant records", match: (doc) => doc.status === "unrelated" },
];

export const Route = createFileRoute("/documents")({
  validateSearch: z.object({ case: z.string().optional(), filter: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Document Explorer | Context War" },
      {
        name: "description",
        content: "Inspect every submitted record: its type, authority, and whether it was used, replaced or ignored.",
      },
      { property: "og:title", content: "Document Explorer | Context War" },
      {
        property: "og:description",
        content: "Inspect every submitted record: its type, authority, and whether it was used, replaced or ignored.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DocumentExplorer,
});

function DocumentExplorer() {
  const search = Route.useSearch();
  const last = useLastAnalysis();
  const loadCase = useServerFn(getSavedCaseFn);
  const savedId = search.case;
  const saved = useQuery({
    queryKey: ["saved-case", savedId],
    queryFn: () => loadCase({ data: { id: savedId ?? "" } }),
    enabled: savedId !== undefined,
    retry: false,
  });

  const current = savedId !== undefined ? saved.data : last;
  const active = FILTERS.find((filter) => filter.key === search.filter) ?? FILTERS[0];

  const header = (
    <PageHeader
      title="Document Explorer"
      description="Every record of a case, with how the agent classified it. When the type or authority cannot be told from the text, it says Unknown."
    />
  );

  if (savedId !== undefined && saved.isPending) {
    return (
      <>
        {header}
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading the saved case
        </p>
      </>
    );
  }

  if (!current || !active) {
    return (
      <>
        {header}
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <p className="font-medium text-foreground">
            {savedId !== undefined ? "This saved case could not be found" : "No case to explore yet"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Analyse a case in the Playground and its documents will show here.</p>
          <Button asChild className="mt-4">
            <Link to="/playground">
              <Sparkles className="size-4" />
              Open the Playground
            </Link>
          </Button>
        </div>
      </>
    );
  }

  const docs = current.analysis.documents;
  const visible = docs.filter(active.match);

  return (
    <>
      {header}
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
        <span className="font-mono text-xs text-foreground">{current.input.case_id}</span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">{current.input.question}</span>
        <DecisionBadge decision={current.analysis.result.decision} />
      </div>

      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter documents">
        {FILTERS.map((filter) => {
          const count = docs.filter(filter.match).length;
          return (
            <Button key={filter.key} asChild size="sm" variant={filter.key === active.key ? "default" : "outline"}>
              <Link to="/documents" search={(prev) => ({ ...prev, filter: filter.key })} replace>
                {filter.label}
                <span className="tabular-nums opacity-70">{count}</span>
              </Link>
            </Button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
          No documents of this kind in this case.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visible.map((doc) => (
            <DocumentCard key={doc.id} doc={doc} />
          ))}
        </div>
      )}
    </>
  );
}

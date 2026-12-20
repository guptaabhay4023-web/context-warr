import { CheckCircle2, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { DECISION_LABEL, DecisionIcon, DocumentCard, RowStatusBadge, decisionSurface } from "@/components/badges";
import { JsonBlock } from "@/components/json-block";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Analysis, CaseInput, DocAnalysis } from "@/lib/engine/types";
import { cn } from "@/lib/utils";

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function DocList({ docs, empty }: { docs: DocAnalysis[]; empty: string }) {
  if (docs.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="grid gap-3">
      {docs.map((doc) => (
        <DocumentCard key={doc.id} doc={doc} />
      ))}
    </div>
  );
}

export function ResultView({
  input,
  analysis,
  onReset,
  footer,
}: {
  input: CaseInput;
  analysis: Analysis;
  onReset?: () => void;
  footer?: ReactNode;
}) {
  const { decision, evidence } = analysis.result;
  const docs = analysis.documents;
  const selected = docs.filter((doc) => doc.selected);
  const superseded = docs.filter((doc) => doc.status === "superseded" || doc.status === "not_in_force");
  const unrelated = docs.filter((doc) => doc.status === "unrelated");
  const conflicting = docs.filter((doc) => doc.status === "conflicting");

  return (
    <div className="grid gap-6" data-testid="result-view">
      <section className={cn("rounded-2xl p-6 sm:p-8", decisionSurface(decision))}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <DecisionIcon decision={decision} className="size-12 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide uppercase opacity-80">Final decision for {input.case_id}</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight" data-testid="decision">
              {DECISION_LABEL[decision]}
            </p>
            <p className="mt-1 text-sm opacity-90">{input.question}</p>
          </div>
          <div className="sm:ml-auto sm:text-right">
            <p className="text-3xl font-semibold tabular-nums">
              {evidence.length}
              <span className="text-base font-normal opacity-70"> of {docs.length}</span>
            </p>
            <p className="text-xs opacity-80">documents cited as evidence</p>
          </div>
        </div>
      </section>

      <Section title="How the answer was reached" hint="These are the real steps the engine took for this case.">
        <ol className="grid gap-3 sm:grid-cols-5">
          {analysis.stages.map((stage, index) => (
            <li key={stage.label} className="rounded-xl border border-border bg-background p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-brand">
                <CheckCircle2 className="size-4 shrink-0" />
                Step {index + 1}
              </div>
              <p className="mt-2 text-sm font-medium text-foreground">{stage.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{stage.detail}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Why this decision" hint="Each rule of the policy in force, checked against the student's records.">
        <p className="text-sm leading-relaxed text-foreground" data-testid="explanation">
          {analysis.explanation}
        </p>
        {analysis.criteria.length > 0 ? (
          <div className="mt-4 overflow-x-auto rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Eligibility criterion</TableHead>
                  <TableHead>Required value</TableHead>
                  <TableHead>Student value</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analysis.criteria.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell className="font-medium">{row.label}</TableCell>
                    <TableCell>{row.required}</TableCell>
                    <TableCell>{row.studentValue}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {[...row.policyDocs, ...row.studentDocs].join(", ")}
                    </TableCell>
                    <TableCell>
                      <RowStatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
            No rules could be checked because no policy in force was found.
          </p>
        )}
      </Section>

      <Section title="Evidence selected" hint="The smallest set of documents that proves the decision. The limit is five.">
        <div className="grid gap-3 md:grid-cols-2">
          {selected.map((doc) => (
            <DocumentCard key={doc.id} doc={doc} />
          ))}
        </div>
      </Section>

      <Section title="Document analysis" hint="How every submitted document was treated.">
        <Tabs defaultValue="selected">
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="selected">Selected ({selected.length})</TabsTrigger>
            <TabsTrigger value="superseded">Superseded ({superseded.length})</TabsTrigger>
            <TabsTrigger value="unrelated">Unrelated ({unrelated.length})</TabsTrigger>
            <TabsTrigger value="conflicting">Conflicting ({conflicting.length})</TabsTrigger>
            <TabsTrigger value="missing">Missing information ({analysis.missing.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="selected" className="mt-4">
            <DocList docs={selected} empty="No documents were selected." />
          </TabsContent>
          <TabsContent value="superseded" className="mt-4">
            <DocList docs={superseded} empty="No document was replaced, drafted or set aside as unofficial." />
          </TabsContent>
          <TabsContent value="unrelated" className="mt-4">
            <DocList docs={unrelated} empty="Every document mattered for this question." />
          </TabsContent>
          <TabsContent value="conflicting" className="mt-4">
            <DocList docs={conflicting} empty="No records of equal authority disagree." />
          </TabsContent>
          <TabsContent value="missing" className="mt-4">
            {analysis.missing.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nothing the policy asks for is missing.</p>
            ) : (
              <ul className="grid gap-2">
                {analysis.missing.map((item) => (
                  <li key={item} className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </Section>

      <Section title="JSON result" hint="Exactly what the API returns for this case: only the decision and the evidence.">
        <JsonBlock value={analysis.result} filename={`${input.case_id}-result.json`} label="Response body" />
      </Section>

      {onReset || footer ? (
        <div className="flex flex-wrap gap-3">
          {onReset ? (
            <Button onClick={onReset} size="lg">
              <RotateCcw className="size-4" />
              Analyse Another Case
            </Button>
          ) : null}
          {footer}
        </div>
      ) : null}
    </div>
  );
}

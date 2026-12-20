import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, ChevronRight, FileStack, HelpCircle, Sparkles, XCircle } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { DecisionBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { overviewQuery } from "@/lib/queries";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview | Context War" },
      {
        name: "description",
        content: "See how many placement cases were analysed, how they were decided and the most recent results.",
      },
      { property: "og:title", content: "Overview | Context War" },
      {
        property: "og:description",
        content: "See how many placement cases were analysed, how they were decided and the most recent results.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(overviewQuery),
  component: Overview,
  errorComponent: OverviewError,
  notFoundComponent: () => <p className="text-sm text-muted-foreground">This page does not exist.</p>,
});

function OverviewError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="rounded-2xl border border-border bg-card p-8 text-center">
      <p className="font-medium text-foreground">The overview could not be loaded.</p>
      <p className="mt-1 text-sm text-muted-foreground">The saved data did not answer. You can still use the Playground.</p>
      <Button
        className="mt-4"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

const FLOW = ["Input Documents", "Document Analysis", "Policy Verification", "Evidence Selection", "Final Decision"];

function Overview() {
  const { data } = useSuspenseQuery(overviewQuery);
  const stats = [
    { label: "Total cases analysed", value: data.total, icon: FileStack, tone: "bg-brand-soft text-brand" },
    { label: "Eligible students", value: data.eligible, icon: CheckCircle2, tone: "bg-success-soft text-success" },
    { label: "Ineligible students", value: data.ineligible, icon: XCircle, tone: "bg-danger-soft text-destructive" },
    { label: "Need more information", value: data.insufficient, icon: HelpCircle, tone: "bg-warning-soft text-warning" },
  ];

  return (
    <>
      <PageHeader
        title="Welcome to Context War"
        description="An agent for a college placement office. Give it a question and a pile of records. It finds the policy that is really in force, checks the student against it and answers with the fewest documents needed to prove it."
        actions={
          <Button asChild size="lg">
            <Link to="/playground">
              <Sparkles className="size-4" />
              Start Analysis
            </Link>
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
        <span className="flex items-center gap-2 font-medium text-foreground">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2.5 rounded-full bg-success" />
          </span>
          System ready
        </span>
        <span className="text-muted-foreground">Decision engine and saved data are answering.</span>
        <span className="text-muted-foreground sm:ml-auto">
          {data.lastTestRun
            ? `Last test run: ${data.lastTestRun.passed} of ${data.lastTestRun.total} passed`
            : "Test Lab has not been run yet"}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-card p-5 shadow-card">
            <span className={`inline-flex size-9 items-center justify-center rounded-lg ${stat.tone}`}>
              <stat.icon className="size-4" />
            </span>
            <p className="mt-4 text-3xl font-semibold tabular-nums text-foreground">{stat.value}</p>
            <p className="mt-1 text-sm text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 className="text-base font-semibold text-foreground">How a case flows</h2>
        <ol className="mt-4 flex flex-col gap-2 md:flex-row md:items-center">
          {FLOW.map((step, index) => (
            <li key={step} className="flex items-center gap-2 md:flex-1">
              <div className="flex flex-1 items-center gap-3 rounded-xl bg-muted px-3 py-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                  {index + 1}
                </span>
                <span className="text-sm font-medium text-foreground">{step}</span>
              </div>
              {index < FLOW.length - 1 ? (
                <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground md:block" />
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-card shadow-card">
        <div className="flex items-center justify-between gap-3 p-5 sm:p-6">
          <h2 className="text-base font-semibold text-foreground">Recent analysis</h2>
          <span className="text-xs text-muted-foreground">Newest first</span>
        </div>
        {data.recent.length === 0 ? (
          <div className="border-t border-border px-6 py-12 text-center">
            <p className="font-medium text-foreground">No cases analysed yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Run the demo case to see it appear here.</p>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/playground">
                Open the Playground
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Case ID</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Final decision</TableHead>
                  <TableHead className="text-right">Documents</TableHead>
                  <TableHead className="text-right">Evidence</TableHead>
                  <TableHead>Analysed</TableHead>
                  <TableHead className="pr-6" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recent.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="pl-6 font-mono text-xs">{row.caseId}</TableCell>
                    <TableCell>{row.subject ?? <span className="text-muted-foreground">Not named</span>}</TableCell>
                    <TableCell>{row.decision ? <DecisionBadge decision={row.decision} /> : "Unknown"}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.documentCount}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.evidenceCount}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {new Date(row.createdAt).toLocaleString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "UTC",
                      })}{" "}
                      UTC
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/documents" search={{ case: row.id }}>
                          View
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </>
  );
}

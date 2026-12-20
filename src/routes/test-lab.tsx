import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, CircleDashed, Loader2, Play, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-shell";
import { DECISION_LABEL } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { checkOutputFn, saveTestRunFn } from "@/lib/context-war.functions";
import { DEMO_CASE, DEMO_EXPECTED, TEST_CASES, type TestCase } from "@/lib/engine/cases";
import { scoreSubmission, type Score } from "@/lib/engine/scoring";
import type { ApiResult, CaseInput, Decision } from "@/lib/engine/types";
import { validateOutput } from "@/lib/engine/validate";
import { overviewQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/test-lab")({
  head: () => ({
    meta: [
      { title: "Test Lab | Context War" },
      {
        name: "description",
        content: "Run the test scenarios against the live API and try the assignment's scoring formula.",
      },
      { property: "og:title", content: "Test Lab | Context War" },
      {
        property: "og:description",
        content: "Run the test scenarios against the live API and try the assignment's scoring formula.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TestLab,
});

interface Outcome {
  passed: boolean;
  expected: string;
  actual: string;
  score?: Score;
}

interface ApiCall {
  status: number;
  body: unknown;
}

async function callApi(body: unknown): Promise<ApiCall> {
  const response = await fetch("/api/context-war", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }
  return { status: response.status, body: parsed };
}

function describe(result: ApiResult): string {
  return `${result.decision}, evidence ${result.evidence.join(", ")}`;
}

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/** Checks one API answer for a decision test. Returns the valid answer, or what went wrong. */
function readAnswer(call: ApiCall, request: CaseInput): { result: ApiResult | null; text: string } {
  if (call.status !== 200) return { result: null, text: `HTTP ${call.status}` };
  const check = validateOutput(
    call.body,
    request.documents.map((doc) => doc.id),
  );
  if (!check.ok) return { result: null, text: `Invalid answer: ${check.errors.join(" ")}` };
  return { result: check.value, text: describe(check.value) };
}

function scoreFor(result: ApiResult | null, decision: Decision, evidence: string[]): Score {
  return scoreSubmission({
    valid: result !== null,
    decisionCorrect: result?.decision === decision,
    submitted: result?.evidence ?? [],
    acceptedSets: [evidence],
  });
}

function TestLab() {
  const queryClient = useQueryClient();
  const checkOutput = useServerFn(checkOutputFn);
  const saveRun = useServerFn(saveTestRunFn);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [runningId, setRunningId] = useState<string | null>(null);

  const runOne = async (test: TestCase): Promise<Outcome> => {
    if (test.kind === "decision") {
      const answer = readAnswer(await callApi(test.request), test.request);
      const expected: ApiResult = { decision: test.expectDecision, evidence: test.expectEvidence };
      return {
        passed:
          answer.result?.decision === test.expectDecision && sameSet(answer.result.evidence, test.expectEvidence),
        expected: describe(expected),
        actual: answer.text,
        score: scoreFor(answer.result, test.expectDecision, test.expectEvidence),
      };
    }
    if (test.kind === "reversal") {
      const before = readAnswer(await callApi(test.before), test.before);
      const after = readAnswer(await callApi(test.after), test.after);
      return {
        passed:
          before.result?.decision === test.expectBefore &&
          after.result?.decision === test.expectAfter &&
          sameSet(after.result.evidence, test.expectEvidence),
        expected: `${test.expectBefore}, then ${test.expectAfter} with evidence ${test.expectEvidence.join(", ")}`,
        actual: `${before.result?.decision ?? before.text}, then ${after.text}`,
        score: scoreFor(after.result, test.expectAfter, test.expectEvidence),
      };
    }
    if (test.kind === "output") {
      const checks = [];
      for (const output of test.outputs) {
        checks.push(await checkOutput({ data: { documentIds: test.documentIds, output } }));
      }
      return {
        passed: checks.every((check) => !check.valid),
        expected: "Rejected as invalid",
        actual: checks.map((check) => (check.valid ? "Accepted" : `Rejected: ${check.errors.join(" ")}`)).join(" | "),
      };
    }
    const call = await callApi(test.body);
    const details = (call.body as { details?: string[] } | null)?.details ?? [];
    return {
      passed: call.status === 400,
      expected: "HTTP 400 with an error message",
      actual: `HTTP ${call.status}${details.length > 0 ? `: ${details.join(" ")}` : ""}`,
    };
  };

  const run = useMutation({
    mutationFn: async () => {
      setOutcomes({});
      const collected: Record<string, Outcome> = {};
      for (const test of TEST_CASES) {
        setRunningId(test.id);
        let outcome: Outcome;
        try {
          outcome = await runOne(test);
        } catch {
          outcome = { passed: false, expected: "An answer from the server", actual: "The server did not answer" };
        }
        collected[test.id] = outcome;
        setOutcomes({ ...collected });
      }
      setRunningId(null);
      const results = TEST_CASES.map((test) => {
        const outcome = collected[test.id];
        return {
          id: test.id,
          title: test.title,
          passed: outcome?.passed ?? false,
          expected: (outcome?.expected ?? "").slice(0, 500),
          actual: (outcome?.actual ?? "").slice(0, 500),
        };
      });
      const passed = results.filter((result) => result.passed).length;
      const summary = { total: results.length, passed, failed: results.length - passed };
      try {
        await saveRun({ data: { ...summary, results } });
        void queryClient.invalidateQueries({ queryKey: overviewQuery.queryKey });
      } catch {
        toast.warning("The tests ran, but this run could not be saved.");
      }
      return summary;
    },
    onSuccess: (summary) => {
      if (summary.failed === 0) toast.success(`All ${summary.total} tests passed.`);
      else toast.error(`${summary.failed} of ${summary.total} tests failed.`);
    },
    onError: () => {
      setRunningId(null);
      toast.error("The test run stopped unexpectedly.");
    },
  });

  const done = Object.values(outcomes);
  const passed = done.filter((outcome) => outcome.passed).length;
  const failed = done.length - passed;

  return (
    <>
      <PageHeader
        title="Test Lab"
        description="Each test sends a real request to the API and compares the answer with what the rules say it should be. Nothing here is pre-marked as passed."
        actions={
          <Button size="lg" onClick={() => run.mutate()} disabled={run.isPending}>
            {run.isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            {run.isPending ? "Running tests" : "Run all tests"}
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total tests", value: TEST_CASES.length, tone: "text-foreground", id: "total" },
          { label: "Passed", value: passed, tone: "text-success", id: "passed" },
          { label: "Failed", value: failed, tone: "text-destructive", id: "failed" },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-border bg-card p-5 shadow-card">
            <p className={cn("text-3xl font-semibold tabular-nums", item.tone)} data-testid={`tests-${item.id}`}>
              {item.value}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{item.label}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 grid gap-3">
        {TEST_CASES.map((test) => {
          const outcome = outcomes[test.id];
          const running = runningId === test.id;
          return (
            <article key={test.id} className="rounded-2xl border border-border bg-card p-5" data-testid={`test-${test.id}`}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">TEST {test.id.slice(1)}</p>
                  <h2 className="mt-0.5 font-semibold text-foreground">{test.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{test.description}</p>
                </div>
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                    outcome
                      ? outcome.passed
                        ? "bg-success-soft text-success"
                        : "bg-danger-soft text-destructive"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {running ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : outcome ? (
                    outcome.passed ? (
                      <CheckCircle2 className="size-3.5" />
                    ) : (
                      <XCircle className="size-3.5" />
                    )
                  ) : (
                    <CircleDashed className="size-3.5" />
                  )}
                  {running ? "Running" : outcome ? (outcome.passed ? "Passed" : "Failed") : "Not run"}
                </span>
              </div>
              {outcome ? (
                <dl className="mt-4 grid gap-3 border-t border-border pt-4 text-sm md:grid-cols-[1fr_1fr_auto]">
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">Expected result</dt>
                    <dd className="mt-1 break-words font-mono text-xs text-foreground">{outcome.expected}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">Actual result</dt>
                    <dd className="mt-1 break-words font-mono text-xs text-foreground">{outcome.actual}</dd>
                  </div>
                  {outcome.score ? (
                    <div>
                      <dt className="text-xs text-muted-foreground">Score</dt>
                      <dd className="mt-1 font-semibold tabular-nums text-foreground">{outcome.score.total} / 100</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
            </article>
          );
        })}
      </section>

      <ScoringSimulator />
    </>
  );
}

const PRESETS: Array<{ label: string; evidence: string[] }> = [
  { label: "Example A: exact evidence", evidence: ["D1", "D3", "D5"] },
  { label: "Example B: one missing", evidence: ["D1", "D3"] },
  { label: "Example C: two extra", evidence: ["D1", "D2", "D3", "D4", "D5"] },
];
const DECISIONS: Decision[] = ["eligible", "ineligible", "insufficient_info"];

function ScoringSimulator() {
  const [decision, setDecision] = useState<Decision>("eligible");
  const [evidence, setEvidence] = useState<string[]>(["D1", "D3", "D5"]);
  const documentIds = DEMO_CASE.documents.map((doc) => doc.id);
  const check = validateOutput({ decision, evidence }, documentIds);
  const score = scoreSubmission({
    valid: check.ok,
    decisionCorrect: decision === DEMO_EXPECTED.decision,
    submitted: evidence,
    acceptedSets: [DEMO_EXPECTED.evidence],
  });
  const toggle = (id: string) =>
    setEvidence((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id].sort()));

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <h2 className="text-lg font-semibold text-foreground">Scoring simulator</h2>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Try any answer for the demo case and see its score. A correct decision is worth 40 points. Evidence is worth up to
        60: 120 × matching IDs ÷ (submitted IDs + expected IDs). The expected evidence is D1, D3, D5.
      </p>

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div className="grid h-fit gap-5">
          <div>
            <p className="text-sm font-medium text-foreground">Try an example</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDecision("eligible");
                    setEvidence(preset.evidence);
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">Submitted decision</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DECISIONS.map((option) => (
                <Button
                  key={option}
                  size="sm"
                  variant={decision === option ? "default" : "outline"}
                  aria-pressed={decision === option}
                  onClick={() => setDecision(option)}
                >
                  {DECISION_LABEL[option]}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">Submitted evidence</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {documentIds.map((id) => (
                <Button
                  key={id}
                  size="sm"
                  variant={evidence.includes(id) ? "default" : "outline"}
                  aria-pressed={evidence.includes(id)}
                  onClick={() => toggle(id)}
                  className="font-mono"
                >
                  {id}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background p-5">
          <p className="text-sm text-muted-foreground">Total score</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums text-foreground" data-testid="sim-total">
            {score.total}
            <span className="text-lg font-normal text-muted-foreground"> / 100</span>
          </p>
          {!check.ok ? (
            <p className="mt-2 rounded-lg bg-danger-soft px-3 py-2 text-sm text-destructive">
              Invalid answer, so it scores 0. {check.errors.join(" ")}
            </p>
          ) : null}
          <div className="mt-5 grid gap-4">
            <Bar label="Decision points" value={score.decisionPoints} max={40} tone="bg-brand" />
            <Bar label="Evidence points" value={score.evidencePoints} max={60} tone="bg-violet" />
          </div>
          <p className="mt-4 font-mono text-xs leading-relaxed text-muted-foreground">
            120 × {score.matching} ÷ ({evidence.length} + {DEMO_EXPECTED.evidence.length}) = {score.evidencePoints}
          </p>
        </div>
      </div>
    </section>
  );
}

function Bar({ label, value, max, tone }: { label: string; value: number; max: number; tone: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-foreground">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {value} / {max}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all duration-300", tone)} style={{ width: `${(value / max) * 100}%` }} />
      </div>
    </div>
  );
}

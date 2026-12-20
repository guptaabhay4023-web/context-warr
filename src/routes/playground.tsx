import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { FileJson, FileSearch, Info, Loader2, Sparkles, Wand2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-shell";
import { ResultView } from "@/components/result-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { analyseCaseFn } from "@/lib/context-war.functions";
import { DEMO_CASE } from "@/lib/engine/cases";
import { formatDocumentLines, parseDocumentLines, parseJsonImport } from "@/lib/engine/input-format";
import { validateCaseInput } from "@/lib/engine/validate";
import { setLastAnalysis, useLastAnalysis } from "@/lib/last-analysis";
import { overviewQuery } from "@/lib/queries";

export const Route = createFileRoute("/playground")({
  head: () => ({
    meta: [
      { title: "Agent Playground | Context War" },
      {
        name: "description",
        content: "Paste a placement question and its records, then get a decision with the smallest set of evidence.",
      },
      { property: "og:title", content: "Agent Playground | Context War" },
      {
        property: "og:description",
        content: "Paste a placement question and its records, then get a decision with the smallest set of evidence.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Playground,
});

const STAGES = [
  "Reading records",
  "Identifying policy",
  "Checking student eligibility",
  "Selecting evidence",
  "Generating final decision",
];

function Hint({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label="More information" className="text-muted-foreground hover:text-foreground">
          <Info className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{text}</TooltipContent>
    </Tooltip>
  );
}

function Playground() {
  const last = useLastAnalysis();
  const queryClient = useQueryClient();
  const analyse = useServerFn(analyseCaseFn);
  const fileInput = useRef<HTMLInputElement>(null);
  const [caseId, setCaseId] = useState("");
  const [question, setQuestion] = useState("");
  const [documentsText, setDocumentsText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [showResult, setShowResult] = useState(false);

  const mutation = useMutation({
    mutationFn: analyse,
    onSuccess: (response) => {
      if (!response.ok) {
        setErrors(response.errors);
        toast.error("The case could not be analysed. See the messages above the button.");
        return;
      }
      setLastAnalysis({ input: response.input, analysis: response.analysis, savedId: response.savedId });
      setShowResult(true);
      void queryClient.invalidateQueries({ queryKey: overviewQuery.queryKey });
      if (response.savedId) toast.success("Analysis complete and saved to the Overview.");
      else toast.warning("Analysis complete, but it could not be saved to the Overview.");
    },
    onError: () => toast.error("The server did not answer. Please try again."),
  });

  const loadDemo = () => {
    setCaseId(DEMO_CASE.case_id);
    setQuestion(DEMO_CASE.question);
    setDocumentsText(formatDocumentLines(DEMO_CASE.documents));
    setErrors([]);
    toast.success("Demo case loaded. Press Analyse Eligibility.");
  };

  const importJson = async (file: File | undefined) => {
    if (!file) return;
    const parsed = parseJsonImport(await file.text());
    if (!parsed.ok) {
      toast.error(parsed.error);
      return;
    }
    if (parsed.value.case_id !== undefined) setCaseId(parsed.value.case_id);
    if (parsed.value.question !== undefined) setQuestion(parsed.value.question);
    setDocumentsText(formatDocumentLines(parsed.value.documents));
    setErrors([]);
    toast.success(`Imported ${parsed.value.documents.length} documents from ${file.name}.`);
  };

  const submit = () => {
    const parsed = parseDocumentLines(documentsText);
    const check = validateCaseInput({ case_id: caseId, question, documents: parsed.documents });
    const problems = [...parsed.errors, ...(check.ok ? [] : check.errors)];
    setErrors(problems);
    if (problems.length > 0 || !check.ok) {
      toast.error("Please fix the highlighted problems first.");
      return;
    }
    mutation.mutate({ data: check.value });
  };

  if (showResult && last) {
    return (
      <>
        <PageHeader title="Analysis result" description="The decision, the evidence behind it and how every document was treated." />
        <ResultView
          input={last.input}
          analysis={last.analysis}
          onReset={() => {
            setShowResult(false);
            setCaseId("");
            setQuestion("");
            setDocumentsText("");
            setErrors([]);
          }}
          footer={
            <Button asChild variant="outline" size="lg">
              <Link to="/documents">
                <FileSearch className="size-4" />
                Open in Document Explorer
              </Link>
            </Button>
          }
        />
      </>
    );
  }

  const documentCount = parseDocumentLines(documentsText).documents.length;

  return (
    <>
      <PageHeader
        title="Agent Playground"
        description="Enter a case, add its records and let the agent decide. New here? Load the demo case first."
        actions={
          <Button variant="outline" onClick={loadDemo} disabled={mutation.isPending}>
            <Wand2 className="size-4" />
            Load Demo Case
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <form
          className="grid gap-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="grid gap-5 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="grid gap-2">
              <Label htmlFor="case-id" className="flex items-center gap-1.5">
                Case ID <Hint text="Any short name for this case, such as CASE-001." />
              </Label>
              <Input id="case-id" value={caseId} onChange={(event) => setCaseId(event.target.value)} placeholder="CASE-001" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="question" className="flex items-center gap-1.5">
                Question <Hint text="Name the student and the drive, for example: Does Asha qualify for the Nexa placement drive?" />
              </Label>
              <Input
                id="question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Does Asha qualify for the Nexa placement drive?"
              />
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="documents" className="flex items-center gap-1.5">
                Documents / Records <Hint text="One document per line. Start each line with its ID, then | and the text." />
              </Label>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  {documentCount} document{documentCount === 1 ? "" : "s"}
                </span>
                <input
                  ref={fileInput}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(event) => {
                    void importJson(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                  <FileJson className="size-4" />
                  Import JSON
                </Button>
              </div>
            </div>
            <Textarea
              id="documents"
              value={documentsText}
              onChange={(event) => setDocumentsText(event.target.value)}
              rows={12}
              spellCheck={false}
              placeholder={"D1 | Final official policy: Minimum CGPA required is 7.0.\nD2 | Draft policy: Minimum CGPA required is 7.5.\nD3 | Student Asha has a CGPA of 7.2."}
              className="font-mono text-sm leading-relaxed"
            />
          </div>

          {errors.length > 0 ? (
            <ul role="alert" className="grid gap-1 rounded-xl bg-danger-soft px-4 py-3 text-sm text-destructive">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : null}

          <Button type="submit" size="lg" disabled={mutation.isPending} className="w-full sm:w-fit">
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            ANALYSE ELIGIBILITY
          </Button>

          {mutation.isPending ? (
            <div aria-live="polite" className="rounded-xl border border-border bg-background p-4">
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Loader2 className="size-4 animate-spin text-brand" />
                The agent is working through these steps
              </p>
              <ol className="mt-3 grid gap-2 sm:grid-cols-5">
                {STAGES.map((stage) => (
                  <li key={stage} className="animate-pulse rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                    {stage}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </form>

        <aside className="grid h-fit gap-4 text-sm">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold text-foreground">How to write documents</h2>
            <p className="mt-2 leading-relaxed text-muted-foreground">
              One per line: the ID, a bar, then the text. A colon works too.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
              {"D1 | Final policy ...\nD2 | Asha has a CGPA of 7.2."}
            </pre>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold text-foreground">What the agent understands</h2>
            <ul className="mt-2 grid gap-1.5 leading-relaxed text-muted-foreground">
              <li>CGPA, active backlogs, branch and attendance rules.</li>
              <li>Final, official, draft, old and unofficial sources.</li>
              <li>Corrections that replace earlier records.</li>
              <li>Records about other students or other drives.</li>
            </ul>
          </div>
          {last ? (
            <Button variant="ghost" className="justify-start" onClick={() => setShowResult(true)}>
              Show the last result ({last.input.case_id})
            </Button>
          ) : null}
        </aside>
      </div>
    </>
  );
}

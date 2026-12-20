import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { JsonBlock } from "@/components/json-block";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { DEMO_CASE, DEMO_EXPECTED } from "@/lib/engine/cases";

export const Route = createFileRoute("/api-docs")({
  head: () => ({
    meta: [
      { title: "API Documentation | Context War" },
      {
        name: "description",
        content: "How to call POST /api/context-war: request format, response format, validation rules and examples.",
      },
      { property: "og:title", content: "API Documentation | Context War" },
      {
        property: "og:description",
        content: "How to call POST /api/context-war: request format, response format, validation rules and examples.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApiDocs,
});

const RULES = [
  "case_id must be present and must be text.",
  "question must be present and must be text.",
  "documents must be a list with at least one document (at most 200).",
  "Every document needs an id and a text. IDs use letters, numbers, - _ . only.",
  "Document IDs must be unique.",
  "The answer always cites between 1 and 5 different document IDs.",
  "Every cited ID exists in the documents you sent. No unknown or repeated IDs.",
  "A valid case returns only two fields: decision and evidence.",
];

const ERRORS = [
  { code: "400", meaning: "The request is not valid JSON, or a required field is missing or wrong. The body lists what to fix." },
  { code: "405", meaning: "The address was called with something other than POST." },
  { code: "500", meaning: "The engine produced an answer that breaks the output rules, so it was not returned." },
];

const HOW = [
  {
    q: "What is the frontend?",
    a: "The part you see and click: the pages, buttons and forms in your browser. Here it is built with React, TypeScript, Tailwind CSS and shadcn components.",
  },
  {
    q: "What is the backend?",
    a: "The part that runs on a server, away from the browser. It receives a case, runs the decision engine, saves the result and sends the answer back.",
  },
  {
    q: "What is an API?",
    a: "A fixed address that programs can send a request to and get an answer from. Ours is POST /api/context-war: send a case as JSON, get a decision and evidence as JSON.",
  },
  {
    q: "Where is the data kept?",
    a: "In Lovable Cloud, which gives the app a PostgreSQL database. It stores each analysed case, its documents, its result and each Test Lab run. That is where the Overview numbers come from.",
  },
  {
    q: "How does the decision engine work?",
    a: "It reads each document and labels it: policy or student record, and final, official, draft, old or unofficial. It keeps only the policy that is in force, lets official corrections replace earlier records, then checks each rule of that policy against the student's trusted records. One proven failure means ineligible. A missing or conflicting fact means insufficient_info. Otherwise the student is eligible.",
  },
  {
    q: "How does evidence selection work?",
    a: "The engine cites only what proves the answer: the policy in force plus one record per rule for eligible, the policy plus the one failing record for ineligible, and the policy plus any conflicting records for insufficient_info. It never cites more than five and never invents an ID.",
  },
  {
    q: "How does the whole system communicate?",
    a: "The Playground sends your case to the server. The server checks the input, runs the engine, checks the output, saves the case and returns the result. The page then shows it. Outside programs use the same engine through POST /api/context-war.",
  },
];

function ApiDocs() {
  const [origin, setOrigin] = useState("https://your-app-address");
  useEffect(() => setOrigin(window.location.origin), []);
  const curl = `curl -X POST ${origin}/api/context-war \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(DEMO_CASE)}'`;

  return (
    <>
      <PageHeader
        title="API Documentation"
        description="The API takes one placement case and answers with a decision and the documents that prove it. It uses the same engine as the Playground."
      />

      <div className="grid gap-6">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
          <h2 className="text-base font-semibold text-foreground">Endpoint</h2>
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-muted px-4 py-3">
            <span className="rounded-md bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">POST</span>
            <code className="break-all font-mono text-sm text-foreground">/api/context-war</code>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Full address: <code className="break-all font-mono text-foreground">{origin}/api/context-war</code>. Send JSON
            with the header <code className="font-mono text-foreground">Content-Type: application/json</code>. No key is
            needed. The same API also answers at{" "}
            <code className="font-mono text-foreground">/api/public/context-war</code>, which stays open to outside
            programs even if the published site is later limited to signed-in visitors.
          </p>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="grid h-fit gap-3">
            <h2 className="text-base font-semibold text-foreground">Request format</h2>
            <JsonBlock value={DEMO_CASE} filename="sample-request.json" label="Sample request" />
          </section>
          <section className="grid h-fit gap-3">
            <h2 className="text-base font-semibold text-foreground">Response format</h2>
            <JsonBlock value={DEMO_EXPECTED} label="Response for the sample request" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              <code className="font-mono text-foreground">decision</code> is one of{" "}
              <code className="font-mono text-foreground">eligible</code>,{" "}
              <code className="font-mono text-foreground">ineligible</code> or{" "}
              <code className="font-mono text-foreground">insufficient_info</code>.{" "}
              <code className="font-mono text-foreground">evidence</code> lists 1 to 5 document IDs.
            </p>
          </section>
        </div>

        <section className="grid gap-3">
          <h2 className="text-base font-semibold text-foreground">Try it from a terminal</h2>
          <JsonBlock value={curl} label="curl" />
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <h2 className="text-base font-semibold text-foreground">Validation rules</h2>
            <ul className="mt-3 grid gap-2 text-sm leading-relaxed text-muted-foreground">
              {RULES.map((rule) => (
                <li key={rule} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                  {rule}
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <h2 className="text-base font-semibold text-foreground">Error responses</h2>
            <ul className="mt-3 grid gap-3 text-sm leading-relaxed text-muted-foreground">
              {ERRORS.map((error) => (
                <li key={error.code} className="flex gap-3">
                  <span className="h-fit rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-foreground">{error.code}</span>
                  {error.meaning}
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <JsonBlock
                value={{ error: "invalid_request", message: "The request is not valid.", details: ["case_id is required and must be text."] }}
                label="Example error body"
              />
            </div>
          </section>
        </div>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
          <h2 className="text-base font-semibold text-foreground">How This Project Works</h2>
          <p className="mt-1 text-sm text-muted-foreground">Plain-English answers for explaining the project in a demo.</p>
          <Accordion type="single" collapsible className="mt-2">
            {HOW.map((item) => (
              <AccordionItem key={item.q} value={item.q}>
                <AccordionTrigger className="text-left">{item.q}</AccordionTrigger>
                <AccordionContent className="leading-relaxed text-muted-foreground">{item.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </div>
    </>
  );
}

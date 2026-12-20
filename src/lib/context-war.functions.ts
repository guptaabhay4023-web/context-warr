// Server functions the screens call. The public HTTP API lives in src/routes/api.
import { createServerFn } from "@tanstack/react-start";
import * as z from "zod";
import { runEngine } from "@/lib/engine/api";
import { validateCaseInput, validateOutput } from "@/lib/engine/validate";
import { loadOverview, loadSavedCase, saveAnalysis, saveTestRunRow } from "./context-war.server";

const caseSchema = z.object({
  case_id: z.string().max(200),
  question: z.string().max(2000),
  documents: z.array(z.object({ id: z.string().max(100), text: z.string().max(6000) })).max(300),
});

/** Analyses a case with the full explanation, and saves it for the Overview page. */
export const analyseCaseFn = createServerFn({ method: "POST" })
  .inputValidator((data) => caseSchema.parse(data))
  .handler(async ({ data }) => {
    const input = validateCaseInput(data);
    if (!input.ok) return { ok: false as const, errors: input.errors };
    const run = runEngine(input.value);
    if (!run.ok) return { ok: false as const, errors: run.errors };
    let savedId: string | null = null;
    try {
      savedId = await saveAnalysis(input.value, run.analysis);
    } catch (error) {
      console.error("Could not save the analysed case", error);
    }
    return { ok: true as const, input: input.value, analysis: run.analysis, savedId };
  });

/** Runs the API's output check on an answer. Used by the Test Lab. */
export const checkOutputFn = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        documentIds: z.array(z.string().max(100)).max(300),
        output: z.object({ decision: z.string().max(50), evidence: z.array(z.string().max(100)).max(50) }),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const check = validateOutput(data.output, data.documentIds);
    return check.ok ? { valid: true, errors: [] as string[] } : { valid: false, errors: check.errors };
  });

export const getOverviewFn = createServerFn({ method: "GET" }).handler(async () => loadOverview());

/** Loads a saved case and analyses it again, so the screen always shows what the engine says now. */
export const getSavedCaseFn = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const input = await loadSavedCase(data.id);
    if (!input) return null;
    const run = runEngine(input);
    return run.ok ? { input, analysis: run.analysis } : null;
  });

export const saveTestRunFn = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        total: z.number().int().min(0).max(100),
        passed: z.number().int().min(0).max(100),
        failed: z.number().int().min(0).max(100),
        results: z
          .array(
            z.object({
              id: z.string().max(20),
              title: z.string().max(200),
              passed: z.boolean(),
              expected: z.string().max(500),
              actual: z.string().max(500),
            }),
          )
          .max(100),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    await saveTestRunRow(data);
    return { saved: true };
  });

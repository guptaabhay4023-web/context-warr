// The HTTP side of the engine: JSON in, { decision, evidence } out.
import { analyseCase } from "./analyse";
import type { Analysis, CaseInput } from "./types";
import { validateCaseInput, validateOutput } from "./validate";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/** Runs the engine and refuses to return an answer that breaks the output rules. */
export function runEngine(input: CaseInput): { ok: true; analysis: Analysis } | { ok: false; errors: string[] } {
  const analysis = analyseCase(input);
  const check = validateOutput(
    analysis.result,
    input.documents.map((doc) => doc.id),
  );
  if (!check.ok) return { ok: false, errors: check.errors };
  return { ok: true, analysis };
}

export async function handleContextWarRequest(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return json({ error: "invalid_json", message: "The request body is not valid JSON." }, 400);
  }
  const input = validateCaseInput(body);
  if (!input.ok) {
    return json({ error: "invalid_request", message: "The request is not valid.", details: input.errors }, 400);
  }
  const run = runEngine(input.value);
  if (!run.ok) {
    return json({ error: "invalid_output", message: "The engine produced an invalid answer.", details: run.errors }, 500);
  }
  // A valid case returns only these two fields.
  return json({ decision: run.analysis.result.decision, evidence: run.analysis.result.evidence }, 200);
}

export function methodNotAllowed(): Response {
  return new Response(JSON.stringify({ error: "method_not_allowed", message: "Use POST." }), {
    status: 405,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json", Allow: "POST, OPTIONS" },
  });
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

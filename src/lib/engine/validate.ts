// Input and output checks for the API.
import type { ApiResult, CaseInput, Decision } from "./types";

export const MAX_DOCUMENTS = 200;
export const MAX_TEXT_LENGTH = 5000;
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/;
const DECISIONS: Decision[] = ["eligible", "ineligible", "insufficient_info"];

export type InputCheck = { ok: true; value: CaseInput } | { ok: false; errors: string[] };

export function validateCaseInput(body: unknown): InputCheck {
  const errors: string[] = [];
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: ["The request body must be a JSON object."] };
  }
  const record = body as Record<string, unknown>;
  const caseId = record["case_id"];
  const question = record["question"];
  const documents = record["documents"];

  if (typeof caseId !== "string" || caseId.trim() === "") errors.push("case_id is required and must be text.");
  else if (caseId.length > 100) errors.push("case_id must be 100 characters or fewer.");
  if (typeof question !== "string" || question.trim() === "") errors.push("question is required and must be text.");
  else if (question.length > 1000) errors.push("question must be 1000 characters or fewer.");

  const clean: CaseInput["documents"] = [];
  if (!Array.isArray(documents) || documents.length === 0) {
    errors.push("documents is required and must be a list with at least one document.");
  } else if (documents.length > MAX_DOCUMENTS) {
    errors.push(`documents can hold at most ${MAX_DOCUMENTS} items.`);
  } else {
    const seen = new Set<string>();
    documents.forEach((item: unknown, index) => {
      const place = `documents[${index}]`;
      if (typeof item !== "object" || item === null) {
        errors.push(`${place} must be an object with id and text.`);
        return;
      }
      const doc = item as Record<string, unknown>;
      const id = doc["id"];
      const text = doc["text"];
      if (typeof id !== "string" || !ID_PATTERN.test(id.trim())) {
        errors.push(`${place}.id must be a short ID such as D1 (letters, numbers, - _ . only).`);
        return;
      }
      const trimmedId = id.trim();
      if (seen.has(trimmedId.toLowerCase())) {
        errors.push(`Document ID ${trimmedId} is used more than once.`);
        return;
      }
      seen.add(trimmedId.toLowerCase());
      if (typeof text !== "string" || text.trim() === "") {
        errors.push(`${place}.text is required and must be text.`);
        return;
      }
      if (text.length > MAX_TEXT_LENGTH) {
        errors.push(`${place}.text must be ${MAX_TEXT_LENGTH} characters or fewer.`);
        return;
      }
      clean.push({ id: trimmedId, text: text.trim() });
    });
  }

  if (errors.length > 0 || typeof caseId !== "string" || typeof question !== "string") {
    return { ok: false, errors };
  }
  return { ok: true, value: { case_id: caseId.trim(), question: question.trim(), documents: clean } };
}

export type OutputCheck = { ok: true; value: ApiResult } | { ok: false; errors: string[] };

/** Checks an answer against the rules of the assignment before it may leave the API. */
export function validateOutput(output: unknown, documentIds: string[]): OutputCheck {
  const errors: string[] = [];
  if (typeof output !== "object" || output === null || Array.isArray(output)) {
    return { ok: false, errors: ["The answer must be a JSON object."] };
  }
  const record = output as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => key !== "decision" && key !== "evidence");
  if (extra.length > 0) errors.push(`Only decision and evidence are allowed. Extra fields: ${extra.join(", ")}.`);

  const decision = record["decision"];
  if (typeof decision !== "string" || !DECISIONS.includes(decision as Decision)) {
    errors.push("decision must be eligible, ineligible or insufficient_info.");
  }
  const evidence = record["evidence"];
  if (!Array.isArray(evidence) || evidence.some((id) => typeof id !== "string")) {
    errors.push("evidence must be a list of document IDs.");
  } else {
    const ids = evidence as string[];
    if (ids.length < 1) errors.push("evidence must cite at least 1 document.");
    if (ids.length > 5) errors.push(`evidence cites ${ids.length} documents. The maximum is 5.`);
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    if (duplicates.length > 0) errors.push(`Duplicate evidence IDs: ${[...new Set(duplicates)].join(", ")}.`);
    const unknown = ids.filter((id) => !documentIds.includes(id));
    if (unknown.length > 0) errors.push(`Unknown evidence IDs: ${[...new Set(unknown)].join(", ")}.`);
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { decision: decision as Decision, evidence: evidence as string[] } };
}

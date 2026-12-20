// Turns what the user pastes into the documents box into a list of documents.
import type { DocInput } from "./types";

export interface ParsedDocuments {
  documents: DocInput[];
  errors: string[];
}

const LINE = /^\s*([A-Za-z0-9][A-Za-z0-9_.-]{0,39})\s*[|:\t]\s*(\S.*)$/;

/** Accepts lines such as "D1 | Final policy ..." or "D1: Final policy ...". */
export function parseDocumentLines(text: string): ParsedDocuments {
  const documents: DocInput[] = [];
  const errors: string[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    if (line.trim() === "") return;
    const match = LINE.exec(line);
    if (match?.[1] !== undefined && match[2] !== undefined) {
      documents.push({ id: match[1], text: match[2].trim() });
      return;
    }
    const last = documents[documents.length - 1];
    if (last) last.text = `${last.text} ${line.trim()}`;
    else errors.push(`Line ${index + 1} needs a document ID first, for example "D1 | your text".`);
  });
  const seen = new Set<string>();
  for (const doc of documents) {
    const key = doc.id.toLowerCase();
    if (seen.has(key)) errors.push(`Document ID ${doc.id} is used more than once.`);
    seen.add(key);
  }
  return { documents, errors };
}

export function formatDocumentLines(documents: DocInput[]): string {
  return documents.map((doc) => `${doc.id} | ${doc.text}`).join("\n");
}

export interface ImportedCase {
  case_id?: string;
  question?: string;
  documents: DocInput[];
}

/** Accepts either a full request object or just a list of {id, text}. */
export function parseJsonImport(raw: string): { ok: true; value: ImportedCase } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  const source = Array.isArray(data) ? { documents: data } : (data as Record<string, unknown> | null);
  const list = source?.["documents"];
  if (!Array.isArray(list)) return { ok: false, error: 'The JSON needs a "documents" list.' };
  const documents: DocInput[] = [];
  for (const item of list as unknown[]) {
    const doc = item as Record<string, unknown> | null;
    const id = doc?.["id"];
    const text = doc?.["text"];
    if (typeof id !== "string" || typeof text !== "string") {
      return { ok: false, error: 'Every document needs an "id" and a "text".' };
    }
    documents.push({ id, text });
  }
  const value: ImportedCase = { documents };
  const caseId = source?.["case_id"];
  const question = source?.["question"];
  if (typeof caseId === "string") value.case_id = caseId;
  if (typeof question === "string") value.question = question;
  return { ok: true, value };
}

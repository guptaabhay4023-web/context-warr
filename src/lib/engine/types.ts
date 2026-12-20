// Shared types for the Context War decision engine.
// Everything in this folder is plain TypeScript with no secrets, so the
// same code can run on the server (API) and in tests.

export type Decision = "eligible" | "ineligible" | "insufficient_info";

export interface DocInput {
  id: string;
  text: string;
}

export interface CaseInput {
  case_id: string;
  question: string;
  documents: DocInput[];
}

/** The exact shape the public API returns for a valid case. */
export interface ApiResult {
  decision: Decision;
  evidence: string[];
}

export type CriterionKey = "cgpa" | "backlogs" | "branch" | "attendance";

export interface Facts {
  cgpa?: { value: number; strict: boolean };
  backlogs?: number;
  branch?: { allowed: string[]; excluded: string[] };
  attendance?: number;
}

export type DocCategory =
  | "official_policy"
  | "policy"
  | "student_record"
  | "correction"
  | "draft"
  | "unofficial"
  | "unknown";

export type DocStatus =
  | "current"
  | "corrected"
  | "superseded"
  | "conflicting"
  | "not_in_force"
  | "unrelated";

export interface DocAnalysis {
  id: string;
  text: string;
  category: DocCategory;
  /** Human readable authority, or "Unknown" when it cannot be established. */
  authority: string;
  status: DocStatus;
  selected: boolean;
  /** Why the document was used, set aside or ignored. */
  note: string;
}

export type RowStatus = "passed" | "failed" | "missing" | "conflicting";

export interface CriterionRow {
  key: CriterionKey;
  label: string;
  required: string;
  studentValue: string;
  status: RowStatus;
  policyDocs: string[];
  studentDocs: string[];
}

export interface Stage {
  label: string;
  detail: string;
}

export interface Analysis {
  result: ApiResult;
  subject: string | null;
  company: string | null;
  explanation: string;
  criteria: CriterionRow[];
  documents: DocAnalysis[];
  missing: string[];
  stages: Stage[];
}

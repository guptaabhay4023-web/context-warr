// Server-only helpers that read and save Context War data.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Analysis, CaseInput, Decision } from "@/lib/engine/types";

/** Saves one analysed case. The result stored is the one the engine produced on the server. */
export async function saveAnalysis(input: CaseInput, analysis: Analysis): Promise<string> {
  const { data: saved, error } = await supabaseAdmin
    .from("analysis_cases")
    .insert({
      case_id: input.case_id,
      question: input.question,
      subject_name: analysis.subject,
      document_count: input.documents.length,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: docsError } = await supabaseAdmin.from("case_documents").insert(
    analysis.documents.map((doc, position) => ({
      analysis_case_id: saved.id,
      doc_id: doc.id,
      content: doc.text,
      position,
      category: doc.category,
      authority: doc.authority,
      status: doc.status,
      is_evidence: doc.selected,
    })),
  );
  const { error: resultError } = await supabaseAdmin.from("analysis_results").insert({
    analysis_case_id: saved.id,
    decision: analysis.result.decision,
    evidence: analysis.result.evidence,
    evidence_count: analysis.result.evidence.length,
    explanation: analysis.explanation,
  });
  if (docsError || resultError) {
    await supabaseAdmin.from("analysis_cases").delete().eq("id", saved.id);
    throw new Error(docsError?.message ?? resultError?.message ?? "Could not save the case.");
  }
  return saved.id;
}

export interface RecentCase {
  id: string;
  caseId: string;
  subject: string | null;
  decision: Decision | null;
  documentCount: number;
  evidenceCount: number;
  createdAt: string;
}

export interface Overview {
  total: number;
  eligible: number;
  ineligible: number;
  insufficient: number;
  recent: RecentCase[];
  lastTestRun: { total: number; passed: number; failed: number; createdAt: string } | null;
}

export async function loadOverview(): Promise<Overview> {
  // Browsers cannot read these tables directly; only this server code can.
  const db = supabaseAdmin;
  const count = async (decision: Decision) => {
    const { count: value, error } = await db
      .from("analysis_results")
      .select("id", { count: "exact", head: true })
      .eq("decision", decision);
    if (error) throw new Error(error.message);
    return value ?? 0;
  };
  const [eligible, ineligible, insufficient, recent, testRun] = await Promise.all([
    count("eligible"),
    count("ineligible"),
    count("insufficient_info"),
    db
      .from("analysis_cases")
      .select("id, case_id, subject_name, document_count, created_at, analysis_results(decision, evidence_count)")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(8),
    db.from("test_runs").select("total, passed, failed, created_at").order("created_at", { ascending: false }).limit(1),
  ]);
  if (recent.error) throw new Error(recent.error.message);
  if (testRun.error) throw new Error(testRun.error.message);
  const last = testRun.data[0];
  return {
    total: eligible + ineligible + insufficient,
    eligible,
    ineligible,
    insufficient,
    recent: recent.data.map((row) => ({
      id: row.id,
      caseId: row.case_id,
      subject: row.subject_name,
      decision: (row.analysis_results?.decision as Decision | undefined) ?? null,
      documentCount: row.document_count,
      evidenceCount: row.analysis_results?.evidence_count ?? 0,
      createdAt: row.created_at,
    })),
    lastTestRun: last
      ? { total: last.total, passed: last.passed, failed: last.failed, createdAt: last.created_at }
      : null,
  };
}

export async function loadSavedCase(id: string): Promise<CaseInput | null> {
  // Browsers cannot read these tables directly; only this server code can.
  const db = supabaseAdmin;
  const { data: found, error } = await db.from("analysis_cases").select("case_id, question").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!found) return null;
  const { data: documents, error: docsError } = await db
    .from("case_documents")
    .select("doc_id, content")
    .eq("analysis_case_id", id)
    .order("position");
  if (docsError) throw new Error(docsError.message);
  return {
    case_id: found.case_id,
    question: found.question,
    documents: documents.map((doc) => ({ id: doc.doc_id, text: doc.content })),
  };
}

export interface TestRunSummary {
  total: number;
  passed: number;
  failed: number;
  results: Array<{ id: string; title: string; passed: boolean; expected: string; actual: string }>;
}

export async function saveTestRunRow(summary: TestRunSummary): Promise<void> {
  const { error } = await supabaseAdmin.from("test_runs").insert(summary);
  if (error) throw new Error(error.message);
}

import { CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import type { Decision, DocAnalysis, DocCategory, DocStatus, RowStatus } from "@/lib/engine/types";
import { cn } from "@/lib/utils";

export const DECISION_LABEL: Record<Decision, string> = {
  eligible: "Eligible",
  ineligible: "Ineligible",
  insufficient_info: "Insufficient Information",
};

const DECISION_STYLE: Record<Decision, string> = {
  eligible: "bg-success-soft text-success",
  ineligible: "bg-danger-soft text-destructive",
  insufficient_info: "bg-warning-soft text-warning",
};

export function DecisionIcon({ decision, className }: { decision: Decision; className?: string }) {
  const Icon = decision === "eligible" ? CheckCircle2 : decision === "ineligible" ? XCircle : HelpCircle;
  return <Icon className={className} aria-hidden="true" />;
}

const pill = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap";

export function DecisionBadge({ decision }: { decision: Decision }) {
  return (
    <span className={cn(pill, DECISION_STYLE[decision])}>
      <DecisionIcon decision={decision} className="size-3.5" />
      {DECISION_LABEL[decision]}
    </span>
  );
}

export function decisionSurface(decision: Decision): string {
  return DECISION_STYLE[decision];
}

export const CATEGORY_LABEL: Record<DocCategory, string> = {
  official_policy: "Official policy",
  policy: "Policy (authority not stated)",
  student_record: "Student record",
  correction: "Correction",
  draft: "Draft",
  unofficial: "Unofficial message",
  unknown: "Unknown",
};

export const STATUS_LABEL: Record<DocStatus, string> = {
  current: "Current",
  corrected: "Corrected",
  superseded: "Superseded",
  conflicting: "Conflicting",
  not_in_force: "Not in force",
  unrelated: "Unrelated",
};

const STATUS_STYLE: Record<DocStatus, string> = {
  current: "bg-brand-soft text-brand",
  corrected: "bg-violet-soft text-violet",
  superseded: "bg-muted text-muted-foreground",
  conflicting: "bg-warning-soft text-warning",
  not_in_force: "bg-muted text-muted-foreground",
  unrelated: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: DocStatus }) {
  return <span className={cn(pill, STATUS_STYLE[status])}>{STATUS_LABEL[status]}</span>;
}

const ROW_STYLE: Record<RowStatus, string> = {
  passed: "bg-success-soft text-success",
  failed: "bg-danger-soft text-destructive",
  missing: "bg-warning-soft text-warning",
  conflicting: "bg-warning-soft text-warning",
};
const ROW_LABEL: Record<RowStatus, string> = {
  passed: "Passed",
  failed: "Failed",
  missing: "Missing",
  conflicting: "Conflicting",
};

export function RowStatusBadge({ status }: { status: RowStatus }) {
  return <span className={cn(pill, ROW_STYLE[status])}>{ROW_LABEL[status]}</span>;
}

export function DocumentCard({ doc, showNote = true }: { doc: DocAnalysis; showNote?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-card p-4 transition-colors",
        doc.selected ? "border-brand/40 shadow-card" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-primary px-2 py-0.5 font-mono text-xs font-medium text-primary-foreground">
          {doc.id}
        </span>
        <span className="text-xs text-muted-foreground">{CATEGORY_LABEL[doc.category]}</span>
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          {doc.selected ? <span className={cn(pill, "bg-primary text-primary-foreground")}>Evidence</span> : null}
          <StatusBadge status={doc.status} />
        </span>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-foreground">{doc.text}</p>
      {showNote ? (
        <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">Authority: </span>
          {doc.authority}
          <span className="mx-2">·</span>
          {doc.note}
        </p>
      ) : null}
    </div>
  );
}

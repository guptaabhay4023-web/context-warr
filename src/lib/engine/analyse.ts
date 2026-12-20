// The decision engine. Pure and deterministic: the same case always gives
// the same answer, and it never uses anything that is not in the documents.
import {
  GENERIC_STUDENT,
  POLICY_LANGUAGE,
  capitalisedWords,
  extractDate,
  extractFacts,
  factKeys,
  findCompanies,
  findStudentNames,
  mentions,
  rankOf,
  readFlags,
  replacedValues,
  withoutRelations,
  type Flags,
} from "./text";
import type {
  Analysis,
  CaseInput,
  CriterionKey,
  CriterionRow,
  Decision,
  DocAnalysis,
  DocCategory,
  DocStatus,
  Facts,
  RowStatus,
  Stage,
} from "./types";

export const MAX_EVIDENCE = 5;
const CRITERIA: CriterionKey[] = ["cgpa", "backlogs", "branch", "attendance"];
const LABELS: Record<CriterionKey, string> = {
  cgpa: "CGPA",
  backlogs: "Active Backlogs",
  branch: "Branch",
  attendance: "Attendance",
};

interface Doc {
  id: string;
  text: string;
  index: number;
  kind: "policy" | "student" | "unknown";
  flags: Flags;
  rank: number;
  facts: Facts;
  /** False when the document is about another student or another company. */
  relevant: boolean;
  status: DocStatus | null;
  note: string;
}

function signature(key: CriterionKey, facts: Facts): string {
  if (key === "cgpa") return `${facts.cgpa?.value}|${facts.cgpa?.strict}`;
  if (key === "backlogs") return String(facts.backlogs);
  if (key === "attendance") return String(facts.attendance);
  return `${[...(facts.branch?.allowed ?? [])].sort().join(",")}|${[...(facts.branch?.excluded ?? [])].sort().join(",")}`;
}

function describeRequirement(key: CriterionKey, facts: Facts): string {
  if (key === "cgpa") return `${facts.cgpa?.strict ? "Above" : "At least"} ${facts.cgpa?.value}`;
  if (key === "backlogs") return facts.backlogs === 0 ? "0" : `At most ${facts.backlogs}`;
  if (key === "attendance") return `At least ${facts.attendance}%`;
  const allowed = facts.branch?.allowed ?? [];
  const excluded = facts.branch?.excluded ?? [];
  if (allowed.length > 0) return allowed.join(", ");
  return `Not ${excluded.join(", ")}`;
}

function describeStudentValue(key: CriterionKey, facts: Facts): string {
  if (key === "cgpa") return String(facts.cgpa?.value);
  if (key === "backlogs") return String(facts.backlogs);
  if (key === "attendance") return `${facts.attendance}%`;
  return facts.branch?.allowed[0] ?? "";
}

function passes(key: CriterionKey, policy: Facts, student: Facts): boolean {
  if (key === "cgpa") {
    const need = policy.cgpa;
    const have = student.cgpa?.value;
    if (!need || have === undefined) return false;
    return need.strict ? have > need.value : have >= need.value;
  }
  if (key === "backlogs") return (student.backlogs ?? Infinity) <= (policy.backlogs ?? 0);
  if (key === "attendance") return (student.attendance ?? -1) >= (policy.attendance ?? 0);
  const branch = student.branch?.allowed[0];
  if (branch === undefined) return false;
  const allowed = policy.branch?.allowed ?? [];
  const excluded = policy.branch?.excluded ?? [];
  if (excluded.includes(branch)) return false;
  return allowed.length === 0 || allowed.includes(branch);
}

interface Resolution {
  /** One document per distinct value at the highest authority. More than one = conflict. */
  winners: Doc[];
  /** Same value as a winner, so not needed. */
  duplicates: Doc[];
  /** Lower authority than the winners. */
  losers: Doc[];
}

function resolve(key: CriterionKey, docs: Doc[]): Resolution {
  const withFact = docs.filter((doc) => factKeys(doc.facts).includes(key));
  const top = Math.max(0, ...withFact.map((doc) => doc.rank));
  const winners: Doc[] = [];
  const duplicates: Doc[] = [];
  const losers: Doc[] = [];
  const seen = new Set<string>();
  for (const doc of withFact) {
    if (doc.rank < top) {
      losers.push(doc);
      continue;
    }
    const sig = signature(key, doc.facts);
    if (seen.has(sig)) duplicates.push(doc);
    else {
      seen.add(sig);
      winners.push(doc);
    }
  }
  // Equal authority but different values: a later written date settles it.
  // Used only when every one of them carries a date and one is clearly the latest.
  if (winners.length > 1) {
    const dated = winners.map((doc) => ({ doc, date: extractDate(doc.text) }));
    const latest = Math.max(...dated.map((entry) => entry.date ?? -1));
    const newest = dated.filter((entry) => entry.date === latest);
    const only = newest[0];
    if (dated.every((entry) => entry.date !== undefined) && newest.length === 1 && only) {
      return { winners: [only.doc], duplicates, losers: [...losers, ...winners.filter((doc) => doc !== only.doc)] };
    }
  }
  return { winners, duplicates, losers };
}

/** The plain numbers a document states, used to match "X, not Y" corrections to the record that said Y. */
function numericValues(facts: Facts): Array<[CriterionKey, number]> {
  const values: Array<[CriterionKey, number]> = [];
  if (facts.cgpa) values.push(["cgpa", facts.cgpa.value]);
  if (facts.backlogs !== undefined) values.push(["backlogs", facts.backlogs]);
  if (facts.attendance !== undefined) values.push(["attendance", facts.attendance]);
  return values;
}

function authorityLabel(doc: Doc): string {
  if (doc.flags.unofficial) return "Unofficial";
  if (doc.flags.draft) return "Draft";
  if (doc.flags.correction && doc.flags.official) return "Official correction";
  if (doc.flags.correction) return "Correction";
  if (doc.flags.outdated) return "Outdated";
  if (doc.flags.official) return "Official";
  return "Unknown";
}

function categoryOf(doc: Doc): DocCategory {
  if (doc.flags.unofficial) return "unofficial";
  if (doc.flags.draft) return "draft";
  if (doc.kind === "unknown") return "unknown";
  if (doc.flags.correction) return "correction";
  if (doc.kind === "policy") return doc.flags.official && !doc.flags.outdated ? "official_policy" : "policy";
  return "student_record";
}

function setStatus(doc: Doc, status: DocStatus, note: string): void {
  if (doc.status === null) {
    doc.status = status;
    doc.note = note;
  }
}

function list(ids: string[]): string {
  if (ids.length <= 1) return ids.join("");
  return `${ids.slice(0, -1).join(", ")} and ${ids[ids.length - 1]}`;
}

export function analyseCase(input: CaseInput): Analysis {
  const stages: Stage[] = [];

  // ---- 1. Work out who and which drive the question is about ----
  const allText = input.documents.map((doc) => doc.text);
  const companies: string[] = [];
  for (const text of [input.question, ...allText]) {
    for (const name of findCompanies(text)) if (!companies.includes(name)) companies.push(name);
  }
  const company =
    findCompanies(input.question)[0] ?? companies.find((name) => mentions(input.question, name)) ?? null;

  const studentNames: string[] = [];
  for (const text of allText) {
    for (const name of findStudentNames(text)) {
      if (!companies.includes(name) && !studentNames.includes(name)) studentNames.push(name);
    }
  }
  const questionNames = capitalisedWords(input.question.replace(/^\s*\w+/, "")).filter(
    (word) => !companies.includes(word),
  );
  const subject =
    questionNames.find((name) => studentNames.includes(name)) ??
    questionNames[0] ??
    (studentNames.length === 1 ? (studentNames[0] ?? null) : null);
  if (subject !== null && !studentNames.includes(subject)) studentNames.push(subject);

  // ---- 2. Read every document ----
  const docs: Doc[] = input.documents.map((source, index) => {
    const flags = readFlags(source.text);
    const namesHere = studentNames.filter((name) => mentions(withoutRelations(source.text), name));
    const companiesHere = companies.filter((name) => mentions(source.text, name));
    let kind: Doc["kind"] = "unknown";
    if (namesHere.length > 0) kind = "student";
    else if (POLICY_LANGUAGE.test(source.text)) kind = "policy";
    else if (GENERIC_STUDENT.test(source.text)) kind = "student";

    const facts = kind === "unknown" ? {} : extractFacts(source.text, kind);
    const doc: Doc = {
      id: source.id,
      text: source.text,
      index,
      kind,
      flags,
      rank: rankOf(flags),
      facts,
      relevant: true,
      status: null,
      note: "",
    };

    if (kind === "student" && subject !== null && namesHere.length > 0 && !namesHere.includes(subject)) {
      doc.relevant = false;
      setStatus(doc, "unrelated", `About another student (${namesHere.join(", ")}).`);
    } else if (kind === "policy" && company !== null && companiesHere.length > 0 && !companiesHere.includes(company)) {
      doc.relevant = false;
      setStatus(doc, "unrelated", `About a different drive (${companiesHere.join(", ")}).`);
    } else if (factKeys(facts).length === 0) {
      doc.relevant = false;
      setStatus(doc, "unrelated", "No policy rule or student fact that matters for this question was found.");
    }
    return doc;
  });
  stages.push({
    label: "Reading records",
    detail: `${docs.length} record${docs.length === 1 ? "" : "s"} read${subject ? ` for ${subject}` : ""}${company ? ` and the ${company} drive` : ""}.`,
  });

  // ---- 3. Explicit "D4 replaces D3" style references ----
  const byLowerId = new Map(docs.map((doc) => [doc.id.toLowerCase(), doc]));
  for (const doc of docs) {
    if (doc.rank === 0) continue;
    const refs = doc.text.matchAll(
      /\b(?:supersedes|replaces|overrides|corrects|amends|updates|correction (?:to|of|for))\s+(?:the\s+)?(?:record|document|doc|entry|policy)?\s*#?([A-Za-z]+[-_]?\d+)\b/gi,
    );
    for (const ref of refs) {
      const target = ref[1] ? byLowerId.get(ref[1].toLowerCase()) : undefined;
      if (target && target !== doc) {
        target.relevant = false;
        target.status = "superseded";
        target.note = `Replaced by ${doc.id}.`;
      }
    }
  }

  // ---- 3b. A correction that names the value it replaces ("is 6.9, not 7.2") ----
  // The record that gave the old value is replaced, even when that record was itself a correction.
  const replacements: Array<[Doc, Doc]> = [];
  for (const doc of docs) {
    if (!doc.flags.correction || doc.rank === 0 || !doc.relevant) continue;
    const oldValues = replacedValues(doc.text);
    if (oldValues.length === 0) continue;
    for (const [key, newValue] of numericValues(doc.facts)) {
      for (const other of docs) {
        if (other === doc || other.kind !== doc.kind || !other.relevant) continue;
        const stated = numericValues(other.facts).find(([otherKey]) => otherKey === key)?.[1];
        if (stated !== undefined && stated !== newValue && oldValues.includes(stated)) replacements.push([doc, other]);
      }
    }
  }
  for (const [newer, older] of replacements) {
    // Two corrections that each claim to replace the other settle nothing.
    if (replacements.some(([a, b]) => a === older && b === newer)) continue;
    older.relevant = false;
    older.status = "superseded";
    older.note = `Replaced by ${newer.id}.`;
  }

  // ---- 4. Find the policy that is in force ----
  const policyDocs = docs.filter((doc) => doc.kind === "policy" && doc.relevant);
  for (const doc of policyDocs) {
    if (doc.flags.unofficial) setStatus(doc, "not_in_force", "Unofficial message. It cannot override an official policy.");
    else if (doc.flags.draft) setStatus(doc, "not_in_force", "Draft policy. A draft is not in force.");
  }
  const usable = policyDocs.filter((doc) => doc.rank >= 2);
  const authoritative = usable.some((doc) => doc.rank >= 3) ? usable.filter((doc) => doc.rank >= 3) : usable;
  for (const doc of policyDocs) {
    if (doc.rank > 0 && !authoritative.includes(doc)) {
      const better = authoritative[0];
      setStatus(
        doc,
        "superseded",
        better ? `Lower authority than ${better.id}, which is the policy in force.` : "Outdated policy. It is not in force.",
      );
    }
  }
  stages.push({
    label: "Identifying policy",
    detail:
      authoritative.length > 0
        ? `Policy in force: ${list(authoritative.map((doc) => doc.id))}.`
        : "No policy that is in force could be established.",
  });

  // ---- 5. Check each rule of that policy against the student's records ----
  const studentDocs = docs.filter((doc) => doc.kind === "student" && doc.relevant);
  for (const doc of studentDocs) {
    if (doc.rank === 0) setStatus(doc, "not_in_force", "Unofficial or unconfirmed. It is not treated as a fact.");
  }
  const trusted = studentDocs.filter((doc) => doc.rank > 0);

  const rows: CriterionRow[] = [];
  const missing: string[] = [];
  for (const key of CRITERIA) {
    const policy = resolve(key, authoritative);
    if (policy.winners.length === 0) continue;
    const student = resolve(key, trusted);
    const firstPolicy = policy.winners[0];
    const firstStudent = student.winners[0];
    if (!firstPolicy) continue;

    for (const doc of policy.losers) setStatus(doc, "superseded", `Replaced by ${firstPolicy.id} for ${LABELS[key]}.`);
    for (const doc of student.losers) {
      setStatus(doc, "superseded", firstStudent ? `Replaced by ${firstStudent.id}.` : "Replaced by a newer record.");
    }
    for (const doc of student.duplicates) {
      setStatus(doc, "unrelated", firstStudent ? `Repeats what ${firstStudent.id} already shows.` : "Repeated record.");
    }

    let status: RowStatus;
    if (student.winners.length === 0) {
      status = "missing";
      missing.push(`${LABELS[key]}: the policy asks for it, but no trustworthy record gives the student's value.`);
    } else {
      const outcomes = policy.winners.flatMap((p) => student.winners.map((s) => passes(key, p.facts, s.facts)));
      const conflicting = policy.winners.length > 1 || student.winners.length > 1;
      if (outcomes.every((ok) => !ok)) status = "failed";
      else if (conflicting) status = "conflicting";
      else status = "passed";
      if (conflicting) {
        const note = `Conflicts with another record of equal authority on ${LABELS[key]}.`;
        if (policy.winners.length > 1) for (const doc of policy.winners) setStatus(doc, "conflicting", note);
        if (student.winners.length > 1) for (const doc of student.winners) setStatus(doc, "conflicting", note);
      }
    }

    rows.push({
      key,
      label: LABELS[key],
      required: policy.winners.map((doc) => describeRequirement(key, doc.facts)).join(" or "),
      studentValue:
        student.winners.length === 0
          ? "Not found"
          : student.winners.map((doc) => describeStudentValue(key, doc.facts)).join(" or "),
      status,
      policyDocs: policy.winners.map((doc) => doc.id),
      studentDocs: student.winners.map((doc) => doc.id),
    });
  }
  stages.push({
    label: "Checking student eligibility",
    detail:
      rows.length > 0
        ? rows.map((row) => `${row.label}: ${row.status}`).join(", ") + "."
        : "No rules to check because no policy is in force.",
  });

  // ---- 6. Decide, and pick the smallest set of evidence that proves it ----
  let decision: Decision;
  let explanation: string;
  const evidence: string[] = [];
  const cite = (...ids: Array<string | undefined>) => {
    for (const id of ids) {
      if (id !== undefined && !evidence.includes(id) && evidence.length < MAX_EVIDENCE) evidence.push(id);
    }
  };
  const who = subject ?? "The student";
  const failed = rows.find((row) => row.status === "failed");
  const unresolved = rows.filter((row) => row.status === "missing" || row.status === "conflicting");

  if (failed) {
    decision = "ineligible";
    cite(failed.policyDocs[0], failed.studentDocs[0]);
    explanation = `${who} is not eligible. The policy in force (${failed.policyDocs[0]}) needs ${failed.label} of ${failed.required.toLowerCase()}, but ${failed.studentDocs[0]} shows ${failed.studentValue}. One proven failure is enough.`;
  } else if (rows.length === 0) {
    decision = "insufficient_info";
    cite(...policyDocs.slice(0, 2).map((doc) => doc.id));
    if (evidence.length === 0) cite(trusted[0]?.id);
    explanation =
      policyDocs.length > 0
        ? "No final or official policy could be established from the documents. Only draft, unofficial or outdated rules were found, so eligibility cannot be decided."
        : "No placement policy was found in the documents, so eligibility cannot be decided.";
    missing.push("An official placement policy for this drive.");
  } else if (unresolved.length > 0) {
    decision = "insufficient_info";
    for (const row of unresolved) cite(...row.policyDocs);
    for (const row of unresolved) if (row.status === "conflicting") cite(...row.studentDocs);
    const parts = unresolved.map((row) =>
      row.status === "missing"
        ? `${row.label} is required but not on record`
        : `records about ${row.label} conflict (${list([...row.policyDocs, ...row.studentDocs])})`,
    );
    explanation = `There is not enough information to decide for ${who}: ${parts.join("; ")}. No rule is proven to be broken, so the answer cannot be "ineligible" either.`;
  } else {
    decision = "eligible";
    for (const row of rows) cite(...row.policyDocs);
    for (const row of rows) cite(row.studentDocs[0]);
    explanation = `${who} is eligible. Every rule in the policy in force (${list(
      [...new Set(rows.flatMap((row) => row.policyDocs))],
    )}) is met: ${rows.map((row) => `${row.label} ${row.studentValue} (needs ${row.required.toLowerCase()})`).join(", ")}.`;
  }

  // The API must always cite at least one real document.
  if (evidence.length === 0) cite(docs.find((doc) => doc.relevant)?.id ?? docs[0]?.id);
  const order = new Map(docs.map((doc) => [doc.id, doc.index]));
  evidence.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  stages.push({ label: "Selecting evidence", detail: `${evidence.length} of ${docs.length} records cited: ${list(evidence)}.` });
  stages.push({ label: "Generating final decision", detail: `Decision: ${decision}.` });

  // ---- 7. Describe every document for the result screen ----
  const usedInRows = new Map<string, CriterionRow[]>();
  for (const row of rows) {
    for (const id of [...row.policyDocs, ...row.studentDocs]) {
      usedInRows.set(id, [...(usedInRows.get(id) ?? []), row]);
    }
  }
  const documents: DocAnalysis[] = docs.map((doc) => {
    const selected = evidence.includes(doc.id);
    const usedFor = usedInRows.get(doc.id) ?? [];
    let status: DocStatus = doc.status ?? "unrelated";
    let note = doc.note;
    if (selected && usedFor.length > 0) {
      const labels = usedFor.map((row) => row.label).join(" and ");
      if (doc.status === "conflicting") {
        status = "conflicting";
        note = `Shows the unresolved conflict about ${labels}.`;
      } else {
        status = doc.flags.correction ? "corrected" : "current";
        note =
          doc.kind === "policy"
            ? `The policy in force. It sets the rule for ${labels}.`
            : `Gives the student's ${labels}${doc.flags.correction ? " after an official correction" : ""}.`;
      }
    } else if (selected) {
      note = `${note} Cited to show why the case cannot be decided.`;
    } else if (doc.status === null) {
      if (usedFor.length > 0) {
        status = "current";
        note = "Valid, but not needed to prove the decision.";
      } else {
        status = "unrelated";
        note = "The policy in force does not ask about this.";
      }
    }
    return {
      id: doc.id,
      text: doc.text,
      category: categoryOf(doc),
      authority: authorityLabel(doc),
      status,
      selected,
      note,
    };
  });

  return {
    result: { decision, evidence },
    subject,
    company,
    explanation,
    criteria: rows,
    documents,
    missing,
    stages,
  };
}

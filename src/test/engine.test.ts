import { describe, expect, it } from "vitest";
import { analyseCase } from "@/lib/engine/analyse";
import { handleContextWarRequest } from "@/lib/engine/api";
import { DEMO_CASE, DEMO_EXPECTED, TEST_CASES } from "@/lib/engine/cases";
import { parseDocumentLines } from "@/lib/engine/input-format";
import { scoreSubmission } from "@/lib/engine/scoring";
import { validateCaseInput, validateOutput } from "@/lib/engine/validate";
import type { CaseInput } from "@/lib/engine/types";

const run = (input: CaseInput) => analyseCase(input).result;

describe("demo case", () => {
  it("returns eligible with D1, D3, D5", () => {
    expect(run(DEMO_CASE)).toEqual(DEMO_EXPECTED);
  });
  it("returns only decision and evidence over the API", async () => {
    const response = await handleContextWarRequest(
      new Request("http://x/api/context-war", { method: "POST", body: JSON.stringify(DEMO_CASE) }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(DEMO_EXPECTED);
  });
});

describe("test lab scenarios", () => {
  for (const test of TEST_CASES) {
    it(`${test.id} ${test.title}`, async () => {
      if (test.kind === "decision") {
        expect(run(test.request)).toEqual({ decision: test.expectDecision, evidence: test.expectEvidence });
      } else if (test.kind === "reversal") {
        expect(run(test.before).decision).toBe(test.expectBefore);
        expect(run(test.after)).toEqual({ decision: test.expectAfter, evidence: test.expectEvidence });
      } else if (test.kind === "output") {
        for (const output of test.outputs) expect(validateOutput(output, test.documentIds).ok).toBe(false);
      } else {
        expect(validateCaseInput(test.body).ok).toBe(false);
        const response = await handleContextWarRequest(
          new Request("http://x", { method: "POST", body: JSON.stringify(test.body) }),
        );
        expect(response.status).toBe(400);
      }
    });
  }
});

describe("rules", () => {
  const policy = { id: "P", text: "Final official policy: minimum CGPA required is 7.0 and zero active backlogs." };

  it("a proven disqualifier beats missing information", () => {
    expect(
      run({
        case_id: "c",
        question: "Is Tara eligible for the Nexa drive?",
        documents: [policy, { id: "A", text: "Tara has two active backlogs." }],
      }),
    ).toEqual({ decision: "ineligible", evidence: ["P", "A"] });
  });

  it("a conflict where every value fails is still ineligible", () => {
    expect(
      run({
        case_id: "c",
        question: "Is Tara eligible?",
        documents: [policy, { id: "A", text: "Tara has a CGPA of 6.1." }, { id: "B", text: "Tara has a CGPA of 6.5." }],
      }).decision,
    ).toBe("ineligible");
  });

  it("an unofficial claim is not a fact", () => {
    expect(
      run({
        case_id: "c",
        question: "Is Tara eligible?",
        documents: [
          policy,
          { id: "A", text: "Tara has a CGPA of 8.0." },
          { id: "B", text: "A classmate says Tara has two active backlogs." },
        ],
      }),
    ).toEqual({ decision: "insufficient_info", evidence: ["P"] });
  });

  it("only a draft policy gives insufficient_info", () => {
    expect(
      run({
        case_id: "c",
        question: "Is Tara eligible?",
        documents: [
          { id: "A", text: "Draft policy: minimum CGPA required is 7.5." },
          { id: "B", text: "Tara has a CGPA of 9.0." },
        ],
      }),
    ).toEqual({ decision: "insufficient_info", evidence: ["A"] });
  });

  it("uses the brief's generic wording and a referenced correction", () => {
    expect(
      run({
        case_id: "c",
        question: "Is the student eligible?",
        documents: [
          { id: "D1", text: "Final official policy: Minimum CGPA required is 7.0." },
          { id: "D2", text: "Draft policy: Minimum CGPA required is 7.5." },
          { id: "D3", text: "Student CGPA is 6.8." },
          { id: "D4", text: "Official correction updates student CGPA to 7.2." },
        ],
      }),
    ).toEqual({ decision: "eligible", evidence: ["D1", "D4"] });
  });

  it("checks branch only when the policy asks for it", () => {
    const result = run({
      case_id: "c",
      question: "Does Asha qualify for the Nexa placement drive?",
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires CGPA of at least 7.0 and is open only to ECE and IT branches." },
        { id: "D3", text: "Asha has a CGPA of 7.2." },
        { id: "D4", text: "Asha belongs to the CSE branch." },
      ],
    });
    expect(result).toEqual({ decision: "ineligible", evidence: ["D1", "D4"] });
  });

  it("handles a 30 document case with noise", () => {
    const noise = Array.from({ length: 24 }, (_, i) => ({
      id: `N${i + 1}`,
      text:
        i % 3 === 0
          ? `Student Rohan has a CGPA of ${(5 + i / 10).toFixed(1)}.`
          : i % 3 === 1
            ? `Orbit's final policy requires CGPA of at least ${(8 + i / 100).toFixed(2)}.`
            : `Notice ${i}: the seminar hall is booked on Friday.`,
    }));
    const result = run({
      case_id: "big",
      question: "Does Asha qualify for the Nexa placement drive?",
      documents: [
        ...noise.slice(0, 12),
        ...DEMO_CASE.documents,
        { id: "D6", text: "Official correction from the registrar: Asha's CGPA is 6.9, not 7.2." },
        ...noise.slice(12),
      ],
    });
    expect(result).toEqual({ decision: "ineligible", evidence: ["D1", "D6"] });
  });
});

describe("scoring", () => {
  const accepted = [["D1", "D3", "D5"]];
  const score = (submitted: string[]) =>
    scoreSubmission({ valid: true, decisionCorrect: true, submitted, acceptedSets: accepted }).total;
  it("matches the three examples in the brief", () => {
    expect(score(["D1", "D3", "D5"])).toBe(100);
    expect(score(["D1", "D3"])).toBe(88);
    expect(score(["D1", "D3", "D5", "D2", "D4"])).toBe(85);
  });
  it("gives 0 for an invalid answer", () => {
    expect(scoreSubmission({ valid: false, decisionCorrect: true, submitted: ["D1"], acceptedSets: accepted }).total).toBe(0);
  });
});

describe("pasted documents", () => {
  it("reads ID | text lines", () => {
    const parsed = parseDocumentLines("D1 | Final policy.\nD2: Draft policy.\n");
    expect(parsed.errors).toEqual([]);
    expect(parsed.documents).toEqual([
      { id: "D1", text: "Final policy." },
      { id: "D2", text: "Draft policy." },
    ]);
  });
});

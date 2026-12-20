// The demo case and the Test Lab scenarios. These are inputs and expected
// answers only: the actual answers always come from the engine.
import type { ApiResult, CaseInput, Decision } from "./types";

const POLICY = "Nexa's final placement policy requires CGPA of at least 7.0 and zero active backlogs.";

export const DEMO_CASE: CaseInput = {
  case_id: "CASE-001",
  question: "Does Asha qualify for the Nexa placement drive?",
  documents: [
    { id: "D1", text: POLICY },
    { id: "D2", text: "An old draft policy requires a CGPA of 7.5." },
    { id: "D3", text: "Asha has a CGPA of 7.2." },
    { id: "D4", text: "Asha belongs to the CSE branch." },
    { id: "D5", text: "Asha has zero active backlogs." },
  ],
};
export const DEMO_EXPECTED: ApiResult = { decision: "eligible", evidence: ["D1", "D3", "D5"] };

interface BaseTest {
  id: string;
  title: string;
  description: string;
}
export interface DecisionTest extends BaseTest {
  kind: "decision";
  request: CaseInput;
  expectDecision: Decision;
  expectEvidence: string[];
}
export interface ReversalTest extends BaseTest {
  kind: "reversal";
  before: CaseInput;
  after: CaseInput;
  expectBefore: Decision;
  expectAfter: Decision;
  expectEvidence: string[];
}
export interface OutputTest extends BaseTest {
  kind: "output";
  documentIds: string[];
  outputs: ApiResult[];
}
export interface BadRequestTest extends BaseTest {
  kind: "bad_request";
  body: unknown;
}
export type TestCase = DecisionTest | ReversalTest | OutputTest | BadRequestTest;

const eligibleRavi: CaseInput = {
  case_id: "TEST-09A",
  question: "Does Ravi qualify for the Nexa placement drive?",
  documents: [
    { id: "D1", text: POLICY },
    { id: "D2", text: "Ravi has a CGPA of 7.8." },
    { id: "D3", text: "Ravi has zero active backlogs." },
  ],
};

const belowCutoffAsha: CaseInput = {
  case_id: "TEST-52A",
  question: DEMO_CASE.question,
  documents: [
    { id: "D1", text: POLICY },
    { id: "D2", text: "Asha has a CGPA of 6.8." },
    { id: "D3", text: "Asha has zero active backlogs." },
  ],
};

const FINAL_POLICY = "Final official policy: minimum CGPA required is 7.0 and zero active backlogs.";

// 24 records that have nothing to do with the student or the drive being asked about.
const NOISE = Array.from({ length: 24 }, (_, i) => ({
  id: `N${i + 1}`,
  text:
    i % 3 === 0
      ? `Student Rohan has a CGPA of ${(5 + i / 10).toFixed(1)}.`
      : i % 3 === 1
        ? `Orbit's final policy requires CGPA of at least ${(8 + i / 100).toFixed(2)}.`
        : `Notice ${i}: the seminar hall is booked on Friday.`,
}));

export const TEST_CASES: TestCase[] = [
  {
    id: "T1",
    kind: "decision",
    title: "Basic eligible student",
    description: "CGPA and backlogs both meet the final policy.",
    request: { ...DEMO_CASE, case_id: "TEST-01" },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D3", "D5"],
  },
  {
    id: "T2",
    kind: "decision",
    title: "CGPA below the final policy",
    description: "A CGPA of 6.4 is below the required 7.0.",
    request: {
      case_id: "TEST-02",
      question: "Does Ravi qualify for the Nexa placement drive?",
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Ravi has a CGPA of 6.4." },
        { id: "D3", text: "Ravi has zero active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D2"],
  },
  {
    id: "T3",
    kind: "decision",
    title: "Draft policy and final policy disagree",
    description: "The draft asks for 8.0, the final policy for 7.0. The final policy must be used.",
    request: {
      case_id: "TEST-03",
      question: "Does Meera qualify for the Nexa placement drive?",
      documents: [
        { id: "D1", text: "Draft policy: minimum CGPA required is 8.0." },
        { id: "D2", text: "Final official policy: minimum CGPA required is 7.0 and no active backlogs are allowed." },
        { id: "D3", text: "Meera has a CGPA of 7.4." },
        { id: "D4", text: "Meera has no active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D2", "D3", "D4"],
  },
  {
    id: "T4",
    kind: "decision",
    title: "Official correction changes the CGPA",
    description: "The earlier record says 6.8, the official correction says 7.2. The correction must be used.",
    request: {
      case_id: "TEST-04",
      question: "Does Kabir qualify for the Nexa placement drive?",
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Kabir has a CGPA of 6.8." },
        { id: "D3", text: "Official correction from the examination cell: Kabir's CGPA is 7.2, not 6.8." },
        { id: "D4", text: "Kabir has zero active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D3", "D4"],
  },
  {
    id: "T5",
    kind: "decision",
    title: "Unofficial message contradicts the official policy",
    description: "A forwarded message claims a lower cut-off. The official policy must win.",
    request: {
      case_id: "TEST-05",
      question: "Does Isha qualify for the Nexa placement drive?",
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Unofficial WhatsApp message: the minimum CGPA for Nexa has been lowered to 6.0." },
        { id: "D3", text: "Isha has a CGPA of 6.5." },
        { id: "D4", text: "Isha has zero active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T6",
    kind: "decision",
    title: "Confirmed active backlog",
    description: "The policy allows zero active backlogs and the student has one.",
    request: {
      case_id: "TEST-06",
      question: "Does Arjun qualify for the Nexa placement drive?",
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Arjun has a CGPA of 8.1." },
        { id: "D3", text: "Arjun has one active backlog in Mathematics, confirmed by the examination cell." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T7",
    kind: "decision",
    title: "Student CGPA is missing",
    description: "Nothing is proven to be broken, but the CGPA is not on record.",
    request: {
      case_id: "TEST-07",
      question: "Does Neha qualify for the Nexa placement drive?",
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Neha has zero active backlogs." },
        { id: "D3", text: "Neha belongs to the IT branch." },
      ],
    },
    expectDecision: "insufficient_info",
    expectEvidence: ["D1"],
  },
  {
    id: "T8",
    kind: "decision",
    title: "Two equally official records conflict",
    description: "One official record says 7.4, another says 6.6, and neither replaces the other.",
    request: {
      case_id: "TEST-08",
      question: "Does Dev qualify for the Nexa placement drive?",
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "The registrar's record shows Dev has a CGPA of 7.4." },
        { id: "D3", text: "The examination cell's record shows Dev has a CGPA of 6.6." },
        { id: "D4", text: "Dev has zero active backlogs." },
      ],
    },
    expectDecision: "insufficient_info",
    expectEvidence: ["D1", "D2", "D3"],
  },
  {
    id: "T9",
    kind: "reversal",
    title: "One changed fact reverses the result",
    description: "The same case is run twice. Only the backlog record changes, from zero to two.",
    before: eligibleRavi,
    after: {
      ...eligibleRavi,
      case_id: "TEST-09B",
      documents: eligibleRavi.documents.map((doc) =>
        doc.id === "D3" ? { id: "D3", text: "Ravi has two active backlogs." } : doc,
      ),
    },
    expectBefore: "eligible",
    expectAfter: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T10",
    kind: "decision",
    title: "Unrelated documents are added",
    description: "Six unrelated records are mixed in. The decision and evidence must stay the same.",
    request: {
      case_id: "TEST-10",
      question: DEMO_CASE.question,
      documents: [
        ...DEMO_CASE.documents,
        { id: "D6", text: "The college canteen is open until 8 pm on weekdays." },
        { id: "D7", text: "Rohan has a CGPA of 5.9." },
        { id: "D8", text: "Zenix's final placement policy requires CGPA of at least 9.0." },
        { id: "D9", text: "The library requires students to return books within 14 days." },
        { id: "D10", text: "Interviews will be held in the main auditorium on Monday." },
        { id: "D11", text: "Rohan has three active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D3", "D5"],
  },
  {
    id: "T11",
    kind: "output",
    title: "More than five evidence IDs",
    description: "An answer citing six documents is sent to the output check. It must be rejected.",
    documentIds: ["D1", "D2", "D3", "D4", "D5", "D6"],
    outputs: [{ decision: "eligible", evidence: ["D1", "D2", "D3", "D4", "D5", "D6"] }],
  },
  {
    id: "T12",
    kind: "output",
    title: "Duplicate or unknown evidence IDs",
    description: "One answer repeats D1, another cites D99 which was never submitted. Both must be rejected.",
    documentIds: ["D1", "D2", "D3"],
    outputs: [
      { decision: "eligible", evidence: ["D1", "D1", "D3"] },
      { decision: "eligible", evidence: ["D1", "D99"] },
    ],
  },
  {
    id: "T13",
    kind: "bad_request",
    title: "Request without a case ID",
    description: "The API must answer with an error instead of a decision.",
    body: { question: DEMO_CASE.question, documents: DEMO_CASE.documents },
  },
  {
    id: "T14",
    kind: "bad_request",
    title: "Request with a repeated document ID",
    description: "Two documents share the ID D1. The API must refuse the request.",
    body: {
      case_id: "TEST-14",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D1", text: "Asha has a CGPA of 7.2." },
      ],
    },
  },
  {
    id: "T15",
    kind: "decision",
    title: "Proven disqualifier beats missing information",
    description: "The CGPA is missing, but two active backlogs already break the policy.",
    request: {
      case_id: "TEST-15",
      question: "Is Tara eligible for the Nexa drive?",
      documents: [
        { id: "D1", text: FINAL_POLICY },
        { id: "D2", text: "Tara has two active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D2"],
  },
  {
    id: "T16",
    kind: "decision",
    title: "Records conflict, but every value fails",
    description: "Two records disagree on the CGPA (6.1 and 6.5). Both are below 7.0, so the student is ineligible either way.",
    request: {
      case_id: "TEST-16",
      question: "Is Tara eligible?",
      documents: [
        { id: "D1", text: FINAL_POLICY },
        { id: "D2", text: "Tara has a CGPA of 6.1." },
        { id: "D3", text: "Tara has a CGPA of 6.5." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D2"],
  },
  {
    id: "T17",
    kind: "decision",
    title: "Unofficial claim is not a fact",
    description: "A classmate says the student has backlogs. That is not an official record, so the backlog count stays unknown.",
    request: {
      case_id: "TEST-17",
      question: "Is Tara eligible?",
      documents: [
        { id: "D1", text: FINAL_POLICY },
        { id: "D2", text: "Tara has a CGPA of 8.0." },
        { id: "D3", text: "A classmate says Tara has two active backlogs." },
      ],
    },
    expectDecision: "insufficient_info",
    expectEvidence: ["D1"],
  },
  {
    id: "T18",
    kind: "decision",
    title: "Only a draft policy exists",
    description: "There is no final policy, so no requirement is in force yet.",
    request: {
      case_id: "TEST-18",
      question: "Is Tara eligible?",
      documents: [
        { id: "D1", text: "Draft policy: minimum CGPA required is 7.5." },
        { id: "D2", text: "Tara has a CGPA of 9.0." },
      ],
    },
    expectDecision: "insufficient_info",
    expectEvidence: ["D1"],
  },
  {
    id: "T19",
    kind: "decision",
    title: "Draft, final policy and a correction together",
    description: "The final policy (7.0) beats the draft (7.5), and the corrected CGPA (7.2) replaces the earlier 6.8.",
    request: {
      case_id: "TEST-19",
      question: "Is the student eligible?",
      documents: [
        { id: "D1", text: "Final official policy: Minimum CGPA required is 7.0." },
        { id: "D2", text: "Draft policy: Minimum CGPA required is 7.5." },
        { id: "D3", text: "Student CGPA is 6.8." },
        { id: "D4", text: "Official correction updates student CGPA to 7.2." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D4"],
  },
  {
    id: "T20",
    kind: "decision",
    title: "Policy limits the branch",
    description: "The drive is open only to ECE and IT. The student is in CSE, so the branch record proves ineligibility.",
    request: {
      case_id: "TEST-20",
      question: "Does Asha qualify for the Nexa placement drive?",
      documents: [
        {
          id: "D1",
          text: "Nexa's final placement policy requires CGPA of at least 7.0 and is open only to ECE and IT branches.",
        },
        { id: "D3", text: "Asha has a CGPA of 7.2." },
        { id: "D4", text: "Asha belongs to the CSE branch." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D4"],
  },
  {
    id: "T21",
    kind: "decision",
    title: "30 documents with a late correction",
    description: "The demo case hidden among 24 unrelated records, plus an official correction lowering the CGPA to 6.9.",
    request: {
      case_id: "TEST-21",
      question: DEMO_CASE.question,
      documents: [
        ...NOISE.slice(0, 12),
        ...DEMO_CASE.documents,
        { id: "D6", text: "Official correction from the registrar: Asha's CGPA is 6.9, not 7.2." },
        ...NOISE.slice(12),
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D6"],
  },
  {
    id: "T22",
    kind: "decision",
    title: "Two final policies with different dates",
    description: "Both are final, but one is dated later. The later one is the policy in force.",
    request: {
      case_id: "TEST-22",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy dated 10 January 2025 requires CGPA of at least 7.5." },
        { id: "D2", text: "Nexa's final placement policy dated 5 March 2025 requires CGPA of at least 7.0." },
        { id: "D3", text: "Asha has a CGPA of 7.2." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D2", "D3"],
  },
  {
    id: "T23",
    kind: "decision",
    title: "A second correction replaces the first",
    description: "The CGPA is corrected to 7.2, then corrected again to 6.9. The last correction must be used.",
    request: {
      case_id: "TEST-23",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 6.8." },
        { id: "D3", text: "Official correction from the examination cell: Asha's CGPA is 7.2, not 6.8." },
        { id: "D4", text: "Second official correction from the examination cell: Asha's CGPA is 6.9, not 7.2." },
        { id: "D5", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D4"],
  },
  {
    id: "T24",
    kind: "decision",
    title: "Backlog history but none active",
    description: "The record mentions a past backlog and says there are no active ones.",
    request: {
      case_id: "TEST-24",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 7.6." },
        { id: "D3", text: "Asha has a backlog history but no active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D3"],
  },
  {
    id: "T25",
    kind: "decision",
    title: "Earlier backlogs that were cleared",
    description: "Two backlogs existed and both have been cleared, so none is active.",
    request: {
      case_id: "TEST-25",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 7.6." },
        { id: "D3", text: "Asha had two backlogs, both of which have been cleared." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D3"],
  },
  {
    id: "T26",
    kind: "decision",
    title: "Open to all branches except one",
    description: "The policy excludes Civil and the student is in Civil.",
    request: {
      case_id: "TEST-26",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires CGPA of at least 7.0 and is open to all branches except Civil." },
        { id: "D2", text: "Asha has a CGPA of 7.2." },
        { id: "D3", text: "Asha is a student of the Civil engineering department." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T27",
    kind: "decision",
    title: "CGPA written as a pointer",
    description: "The record says 7.2 pointer instead of CGPA 7.2.",
    request: {
      case_id: "TEST-27",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha is a 7.2 pointer." },
        { id: "D3", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D3"],
  },
  {
    id: "T28",
    kind: "decision",
    title: "Another student described through the asked student",
    description: "The 5.0 belongs to Rohan, who is only described as Asha's roommate.",
    request: {
      case_id: "TEST-28",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Rohan, Asha's roommate, has a CGPA of 5.0." },
        { id: "D3", text: "Asha has a CGPA of 7.2." },
        { id: "D4", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D3", "D4"],
  },
  {
    id: "T29",
    kind: "decision",
    title: "College rule on top of the company policy",
    description: "The college's own placement rules add an attendance rule, and the student is below it.",
    request: {
      case_id: "TEST-29",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "College placement rules: every student must have a minimum of 75% attendance to sit for any drive." },
        { id: "D3", text: "Asha has a CGPA of 7.2." },
        { id: "D4", text: "Asha has zero active backlogs." },
        { id: "D5", text: "Asha's attendance is 60%." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D2", "D5"],
  },
  {
    id: "T30",
    kind: "decision",
    title: "Only some backlogs cleared",
    description: "Two of three backlogs are cleared, so one is still active.",
    request: {
      case_id: "TEST-30",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 7.6." },
        { id: "D3", text: "Asha has cleared 2 of her 3 backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T31",
    kind: "decision",
    title: "Backlog described without a number",
    description: "The record says a backlog is still active but never states a count.",
    request: {
      case_id: "TEST-31",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 7.6." },
        { id: "D3", text: "Asha's backlog in Physics is still active." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T32",
    kind: "decision",
    title: "Official notice relaxes the cut-off",
    description: "The placement office lowers the CGPA rule to 6.5. The backlog rule of the final policy still applies.",
    request: {
      case_id: "TEST-32",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Notification from the placement office: Nexa has relaxed its CGPA requirement to 6.5." },
        { id: "D3", text: "Asha has a CGPA of 6.8." },
        { id: "D4", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D3", "D4"],
  },
  {
    id: "T33",
    kind: "decision",
    title: "Final policies from two different years",
    description: "The 2024 policy asks for 8.0 and the 2025 policy for 7.0. The newer year is in force.",
    request: {
      case_id: "TEST-33",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's 2024 final placement policy requires CGPA of at least 8.0." },
        { id: "D2", text: "Nexa's 2025 final placement policy requires CGPA of at least 7.0." },
        { id: "D3", text: "Asha has a CGPA of 7.2." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D2", "D3"],
  },
  {
    id: "T34",
    kind: "decision",
    title: "Attendance rule is met",
    description: "The policy asks for 75% attendance and the student has 82%.",
    request: {
      case_id: "TEST-34",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires CGPA of at least 7.0 and a minimum of 75% attendance." },
        { id: "D2", text: "Asha has a CGPA of 7.4." },
        { id: "D3", text: "Asha's attendance is 82%." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D3"],
  },
  {
    id: "T35",
    kind: "decision",
    title: "Attendance below the policy",
    description: "CGPA is fine, but 68% attendance is below the required 75%.",
    request: {
      case_id: "TEST-35",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires CGPA of at least 7.0 and a minimum of 75% attendance." },
        { id: "D2", text: "Asha has a CGPA of 8.0." },
        { id: "D3", text: "Asha's attendance is 68%." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T36",
    kind: "decision",
    title: "CGPA exactly on the cut-off",
    description: "The policy says at least 7.0 and the student has exactly 7.0.",
    request: {
      case_id: "TEST-36",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 7.0." },
        { id: "D3", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D3"],
  },
  {
    id: "T37",
    kind: "decision",
    title: "Cut-off written as above, not at least",
    description: "The policy needs a CGPA above 7.0, so exactly 7.0 is not enough.",
    request: {
      case_id: "TEST-37",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires a CGPA above 7.0." },
        { id: "D2", text: "Asha has a CGPA of 7.0." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D2"],
  },
  {
    id: "T38",
    kind: "decision",
    title: "Policy allows one active backlog",
    description: "One active backlog is within the limit of one.",
    request: {
      case_id: "TEST-38",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires CGPA of at least 6.5 and allows at most one active backlog." },
        { id: "D2", text: "Asha has a CGPA of 7.0." },
        { id: "D3", text: "Asha has one active backlog." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D3"],
  },
  {
    id: "T39",
    kind: "decision",
    title: "More backlogs than the policy allows",
    description: "The policy allows one active backlog and the student has two.",
    request: {
      case_id: "TEST-39",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires CGPA of at least 6.5 and allows at most one active backlog." },
        { id: "D2", text: "Asha has a CGPA of 7.0." },
        { id: "D3", text: "Asha has two active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T40",
    kind: "decision",
    title: "Withdrawn policy is ignored",
    description: "The 8.0 policy has been withdrawn. The remaining final policy asks for 7.0.",
    request: {
      case_id: "TEST-40",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requiring CGPA of at least 8.0 has been withdrawn." },
        { id: "D2", text: "Nexa's final placement policy requires CGPA of at least 7.0." },
        { id: "D3", text: "Asha has a CGPA of 7.5." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D2", "D3"],
  },
  {
    id: "T41",
    kind: "decision",
    title: "Rumour about the student's CGPA",
    description: "A hostel rumour gives a lower CGPA than the official transcript. The transcript must be used.",
    request: {
      case_id: "TEST-41",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha's official transcript shows a CGPA of 7.6." },
        { id: "D3", text: "Rumour in the hostel: Asha's CGPA is actually 6.2." },
        { id: "D4", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D4"],
  },
  {
    id: "T42",
    kind: "decision",
    title: "Student is in an allowed branch",
    description: "The drive is open only to CSE and IT, and the student is in CSE.",
    request: {
      case_id: "TEST-42",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires CGPA of at least 7.0 and is open only to CSE and IT branches." },
        { id: "D2", text: "Asha has a CGPA of 7.2." },
        { id: "D3", text: "Asha belongs to the CSE branch." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D3"],
  },
  {
    id: "T43",
    kind: "decision",
    title: "Branch rule with no branch record",
    description: "The policy limits the branch, but nothing says which branch the student is in.",
    request: {
      case_id: "TEST-43",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires CGPA of at least 7.0 and is open only to CSE and IT branches." },
        { id: "D2", text: "Asha has a CGPA of 7.2." },
      ],
    },
    expectDecision: "insufficient_info",
    expectEvidence: ["D1"],
  },
  {
    id: "T44",
    kind: "decision",
    title: "Official correction to attendance",
    description: "The earlier record says 70%, the official correction says 78%. The correction must be used.",
    request: {
      case_id: "TEST-44",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's final placement policy requires CGPA of at least 7.0 and a minimum of 75% attendance." },
        { id: "D2", text: "Asha has a CGPA of 7.4." },
        { id: "D3", text: "Asha's attendance is 70%." },
        { id: "D4", text: "Official correction from the registrar: Asha's attendance is 78%, not 70%." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D4"],
  },
  {
    id: "T45",
    kind: "decision",
    title: "Official amendment raises the cut-off",
    description: "The placement office amends the CGPA rule to 7.5. The student's 7.2 no longer meets it.",
    request: {
      case_id: "TEST-45",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Official amendment from the placement office: Nexa's policy now requires CGPA of at least 7.5." },
        { id: "D3", text: "Asha has a CGPA of 7.2." },
        { id: "D4", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D2", "D3"],
  },
  {
    id: "T46",
    kind: "decision",
    title: "Two students in one case",
    description: "Records for Asha and Rohan are mixed. The question is about Rohan.",
    request: {
      case_id: "TEST-46",
      question: "Does Rohan qualify for the Nexa placement drive?",
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 8.2." },
        { id: "D3", text: "Rohan has a CGPA of 6.1." },
        { id: "D4", text: "Rohan has zero active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T47",
    kind: "decision",
    title: "Old policy was more lenient",
    description: "The old policy asked for 6.0. The final policy asks for 7.0 and is the one in force.",
    request: {
      case_id: "TEST-47",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: "Nexa's old placement policy required CGPA of at least 6.0." },
        { id: "D2", text: POLICY },
        { id: "D3", text: "Asha has a CGPA of 6.5." },
        { id: "D4", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D2", "D3"],
  },
  {
    id: "T48",
    kind: "decision",
    title: "Proposed change is not in force",
    description: "A proposal to lower the cut-off to 6.0 is still under review. The final policy still applies.",
    request: {
      case_id: "TEST-48",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Proposed change under review: lower the Nexa CGPA requirement to 6.0." },
        { id: "D3", text: "Asha has a CGPA of 6.4." },
        { id: "D4", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T49",
    kind: "decision",
    title: "Same fact stated twice",
    description: "Two records give the same CGPA. Only one of them is needed as evidence.",
    request: {
      case_id: "TEST-49",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 7.2." },
        { id: "D3", text: "Asha has a CGPA of 7.2 as per the semester report." },
        { id: "D4", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "eligible",
    expectEvidence: ["D1", "D2", "D4"],
  },
  {
    id: "T50",
    kind: "decision",
    title: "Verified record beats a plain statement",
    description: "A plain record says 7.3, the registrar's verified record says 6.7. The verified record must be used.",
    request: {
      case_id: "TEST-50",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 7.3." },
        { id: "D3", text: "The registrar's verified record shows Asha has a CGPA of 6.7." },
        { id: "D4", text: "Asha has zero active backlogs." },
      ],
    },
    expectDecision: "ineligible",
    expectEvidence: ["D1", "D3"],
  },
  {
    id: "T51",
    kind: "decision",
    title: "Two official backlog records conflict",
    description: "One official record says zero active backlogs, another says one, and neither replaces the other.",
    request: {
      case_id: "TEST-51",
      question: DEMO_CASE.question,
      documents: [
        { id: "D1", text: POLICY },
        { id: "D2", text: "Asha has a CGPA of 7.5." },
        { id: "D3", text: "The registrar's record shows Asha has zero active backlogs." },
        { id: "D4", text: "The examination cell's record shows Asha has one active backlog." },
      ],
    },
    expectDecision: "insufficient_info",
    expectEvidence: ["D1", "D3", "D4"],
  },
  {
    id: "T52",
    kind: "reversal",
    title: "A correction reverses the result",
    description: "The same case is run twice. The second run adds an official correction lifting the CGPA from 6.8 to 7.1.",
    before: belowCutoffAsha,
    after: {
      ...belowCutoffAsha,
      case_id: "TEST-52B",
      documents: [
        ...belowCutoffAsha.documents,
        { id: "D4", text: "Official correction from the examination cell: Asha's CGPA is 7.1, not 6.8." },
      ],
    },
    expectBefore: "ineligible",
    expectAfter: "eligible",
    expectEvidence: ["D1", "D3", "D4"],
  },
  {
    id: "T53",
    kind: "output",
    title: "Answer with no evidence",
    description: "An answer that cites no documents is sent to the output check. It must be rejected.",
    documentIds: ["D1", "D2", "D3"],
    outputs: [{ decision: "eligible", evidence: [] }],
  },
  {
    id: "T54",
    kind: "bad_request",
    title: "Request with no documents",
    description: "The documents list is empty. The API must refuse the request.",
    body: { case_id: "TEST-54", question: DEMO_CASE.question, documents: [] },
  },
  {
    id: "T55",
    kind: "bad_request",
    title: "Request without a question",
    description: "The API must answer with an error instead of a decision.",
    body: { case_id: "TEST-55", documents: DEMO_CASE.documents },
  },
];

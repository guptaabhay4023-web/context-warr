// Reading helpers: turn one short document into structured facts and flags.
import type { CriterionKey, Facts } from "./types";

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  no: 0,
  nil: 0,
  none: 0,
  any: 0,
  one: 1,
  single: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

function wordToNumber(word: string): number | undefined {
  const lower = word.toLowerCase();
  if (/^\d+$/.test(lower)) return Number(lower);
  return NUMBER_WORDS[lower];
}

/** Removes the "old value" part of a correction so only the new value is read. */
function stripReplacedValues(text: string): string {
  return text
    .replace(/,?\s*\b(?:not|instead of|rather than)\s+\d+(?:\.\d+)?%?/gi, "")
    .replace(/\bfrom\s+\d+(?:\.\d+)?%?\s+to\s+/gi, "to ");
}

/** The old values a correction says it replaces: "is 6.9, not 7.2" or "from 7.2 to 6.9" gives [7.2]. */
export function replacedValues(text: string): number[] {
  const found: number[] = [];
  for (const match of text.matchAll(/\b(?:not|instead of|rather than)\s+(\d+(?:\.\d+)?)/gi)) {
    if (match[1] !== undefined) found.push(Number(match[1]));
  }
  for (const match of text.matchAll(/\bfrom\s+(\d+(?:\.\d+)?)%?\s+to\s+/gi)) {
    if (match[1] !== undefined) found.push(Number(match[1]));
  }
  return found;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_NAME =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

/**
 * Reads a date written in the document as a sortable number (yyyymmdd).
 * Returns undefined when no date can be read, so nothing is guessed.
 */
export function extractDate(text: string): number | undefined {
  const stamp = (year: number, month: number, day: number) =>
    month >= 1 && month <= 12 && day >= 0 && day <= 31 ? year * 10000 + month * 100 + day : undefined;
  const monthNumber = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

  const iso = /\b((?:19|20)\d{2})-(\d{1,2})-(\d{1,2})\b/.exec(text);
  if (iso?.[1] && iso[2] && iso[3]) return stamp(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_NAME}\\.?,?\\s+((?:19|20)\\d{2})\\b`, "i").exec(text);
  if (dayFirst?.[1] && dayFirst[2] && dayFirst[3]) {
    return stamp(Number(dayFirst[3]), monthNumber(dayFirst[2]), Number(dayFirst[1]));
  }
  const monthFirst = new RegExp(`\\b${MONTH_NAME}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+((?:19|20)\\d{2})\\b`, "i").exec(text);
  if (monthFirst?.[1] && monthFirst[2] && monthFirst[3]) {
    return stamp(Number(monthFirst[3]), monthNumber(monthFirst[1]), Number(monthFirst[2]));
  }
  const slashed = /\b(\d{1,2})[/.](\d{1,2})[/.]((?:19|20)\d{2})\b/.exec(text);
  if (slashed?.[1] && slashed[2] && slashed[3]) return stamp(Number(slashed[3]), Number(slashed[2]), Number(slashed[1]));

  const monthYear = new RegExp(`\\b${MONTH_NAME}\\.?,?\\s+((?:19|20)\\d{2})\\b`, "i").exec(text);
  if (monthYear?.[1] && monthYear[2]) return stamp(Number(monthYear[2]), monthNumber(monthYear[1]), 0);
  // Only a year, as in "Nexa's 2025 final policy". Two different years in one text settle nothing.
  const years = [...new Set(text.match(/\b(?:19|20)\d{2}\b/g) ?? [])];
  if (years.length === 1 && years[0] !== undefined) return Number(years[0]) * 10000;
  return undefined;
}

export function extractCgpa(raw: string): Facts["cgpa"] {
  const text = stripReplacedValues(raw);
  const before = /(\d{1,2}(?:\.\d+)?)\s*(?:\+\s*)?(?:cgpa|gpa|cpi)\b/i.exec(text);
  if (before?.[1] !== undefined) {
    const value = Number(before[1]);
    if (value > 0 && value <= 10) return { value, strict: false };
  }
  const pointer = /(\d{1,2}(?:\.\d+)?)[\s-]*pointer\b/i.exec(text);
  if (pointer?.[1] !== undefined) {
    const value = Number(pointer[1]);
    if (value > 0 && value <= 10) return { value, strict: false };
  }
  const after =
    /\b(?:cgpa|gpa|cpi)\b([^\d]{0,45}?)(\d{1,2}(?:\.\d+)?)(?!\s*(?:(?:active|pending|current)\s+)*(?:backlog|arrear))(?!\s*%)/i.exec(
      text,
    );
  if (after?.[1] !== undefined && after[2] !== undefined) {
    const value = Number(after[2]);
    if (value > 0 && value <= 10) {
      const strict =
        /(?:above|greater than|more than|exceeds?|exceeding|higher than|>)\s*(?:a |an |the )?(?:of )?$/i.test(
          after[1],
        ) && !/(?:or|and)\s+above/i.test(after[1]);
      return { value, strict };
    }
  }
  return undefined;
}

const BACKLOG_ADJ = "(?:(?:active|pending|current|standing|outstanding|uncleared|live|existing|open)\\s+)*";
const BACKLOG_BEFORE = new RegExp(
  `\\b(zero|no|nil|\\d+|one|two|three|four|five|six|seven|eight|nine|ten|an?|single|any)\\s+${BACKLOG_ADJ}(?:backlogs?|arrears?)\\b(?!\\s+(?:history|histories|record|records|policy|rule|rules))`,
  "i",
);
const BACKLOG_AFTER =
  /\b(?:backlogs?|arrears?)\b\s*(?:count\s*)?(?:is|are|=|:|-)\s*(zero|nil|none|no|\d+|one|two|three|four|five)\b/i;
const NEGATION_BEFORE = /(?:\b(?:no|not|never|without|cannot|free of)|n't)\b[^.;]{0,25}$/i;

export function extractBacklogs(text: string, side: "policy" | "student"): number | undefined {
  // "has cleared 2 of her 3 backlogs" leaves 1 active.
  const partly =
    /\bclear(?:ed|s)?\s+(\d+|one|two|three|four|five)\s+(?:out\s+)?of\s+(?:(?:his|her|their|the)\s+)?(\d+|two|three|four|five|six)\s+(?:backlogs?|arrears?)/i.exec(
      text,
    );
  if (partly?.[1] !== undefined && partly[2] !== undefined) {
    const done = wordToNumber(partly[1]);
    const total = wordToNumber(partly[2]);
    if (done !== undefined && total !== undefined && total >= done) return total - done;
  }
  // "has cleared all her backlogs", "had two backlogs, both of which have been cleared".
  // "has not cleared", "yet to be cleared" and similar are not treated as cleared.
  const notCleared = /\b(?:not|never|yet to|still to|unable to|failed to)\b[^.;]{0,25}\bclear|n't\b[^.;]{0,25}\bclear|\buncleared\b/i.test(text);
  if (
    !notCleared &&
    (/\b(?:cleared|clears)\b[^.;]{0,20}\b(?:all|every|both|each|his|her|their|the)\b[^.;]{0,15}(?:backlogs?|arrears?)/i.test(
      text,
    ) ||
      /\b(?:all|both)\s+(?:the\s+)?(?:backlogs?|arrears?)\s+(?:are |were |have been |has been )?cleared/i.test(text) ||
      /(?:backlogs?|arrears?)\b[^.;]{0,40}\b(?:all|both|each)\b[^.;]{0,30}\bcleared\b/i.test(text))
  ) {
    return 0;
  }
  const match = BACKLOG_BEFORE.exec(text);
  if (match?.[1] !== undefined) {
    const word = match[1].toLowerCase();
    const negated = NEGATION_BEFORE.test(text.slice(0, match.index));
    if (word === "a" || word === "an") {
      // "has an active backlog" = 1 for a student; "must not have a backlog" = 0 allowed.
      if (side === "policy") return 0;
      return negated ? 0 : 1;
    }
    if (word === "single") return side === "student" && negated ? 0 : 1;
    return wordToNumber(word);
  }
  const after = BACKLOG_AFTER.exec(text);
  if (after?.[1] !== undefined) return wordToNumber(after[1]);
  // "Her backlog in Physics is still active": one backlog, with no number written.
  if (
    side === "student" &&
    /\b(?:backlog|arrear)\b[^.;]{0,40}\b(?:is|remains)\s+(?:still\s+|currently\s+)?(?:active|pending|uncleared|outstanding)\b/i.test(text)
  ) {
    return 1;
  }
  return undefined;
}

const BRANCH_LONG: Array<[RegExp, string]> = [
  [/computer science/i, "CSE"],
  [/information technology/i, "IT"],
  [/electronics/i, "ECE"],
  [/electrical/i, "EEE"],
  [/mechanical/i, "ME"],
  [/\bcivil\b/i, "CIVIL"],
  [/chemical/i, "CHE"],
  [/biotech/i, "BT"],
];
const BRANCH_SHORT = /\b(CSE|CS|IT|ECE|EEE|EE|ME|MECH|CIVIL|CE|AIML|AIDS|AI|DS|CHE|BT|MCA|MBA)\b/g;
const BRANCH_ALIAS: Record<string, string> = { CS: "CSE", MECH: "ME" };

interface BranchHit {
  name: string;
  index: number;
}

function findBranches(text: string): BranchHit[] {
  const hits: BranchHit[] = [];
  for (const match of text.matchAll(BRANCH_SHORT)) {
    const token = match[1];
    if (token === undefined) continue;
    hits.push({ name: BRANCH_ALIAS[token] ?? token, index: match.index });
  }
  for (const [pattern, name] of BRANCH_LONG) {
    const match = pattern.exec(text);
    if (match) hits.push({ name, index: match.index });
  }
  const seen = new Set<string>();
  return hits
    .sort((a, b) => a.index - b.index)
    .filter((hit) => (seen.has(hit.name) ? false : (seen.add(hit.name), true)));
}

export function extractBranch(text: string, side: "policy" | "student"): Facts["branch"] {
  const hits = findBranches(text);
  if (hits.length === 0) return undefined;
  if (side === "student") {
    const context =
      /branch|department|dept|stream|student|studying|studies|enrolled|majoring|b\.?\s?tech|engineering|belongs to/i;
    if (!context.test(text)) return undefined;
    const first = hits[0];
    return first ? { allowed: [first.name], excluded: [] } : undefined;
  }
  const marker = /except|excluding|not open to|not eligible|not allowed|barred|ineligible|cannot apply/i.exec(text);
  if (!marker && /\ball\s+(?:branches|departments|streams)\b/i.test(text)) return undefined;
  if (!/branch|department|stream|open to|\bonly\b|restricted|students? (?:from|of)|allowed/i.test(text)) {
    return undefined;
  }
  const allowed: string[] = [];
  const excluded: string[] = [];
  for (const hit of hits) {
    if (marker && hit.index > marker.index) excluded.push(hit.name);
    else allowed.push(hit.name);
  }
  return { allowed, excluded };
}

export function extractAttendance(raw: string): number | undefined {
  const text = stripReplacedValues(raw);
  const after = /attendance[^\d]{0,40}?(\d{1,3}(?:\.\d+)?)\s*(?:%|percent|per cent)?/i.exec(text);
  const before = /(\d{1,3}(?:\.\d+)?)\s*(?:%|percent|per cent)\s*attendance/i.exec(text);
  const found = before?.[1] ?? after?.[1];
  if (found === undefined) return undefined;
  const value = Number(found);
  return value >= 0 && value <= 100 ? value : undefined;
}

export function extractFacts(text: string, side: "policy" | "student"): Facts {
  const facts: Facts = {};
  const cgpa = extractCgpa(text);
  if (cgpa) facts.cgpa = cgpa;
  const backlogs = extractBacklogs(text, side);
  if (backlogs !== undefined) facts.backlogs = backlogs;
  const branch = extractBranch(text, side);
  if (branch) facts.branch = branch;
  const attendance = extractAttendance(text);
  if (attendance !== undefined) facts.attendance = attendance;
  return facts;
}

export function factKeys(facts: Facts): CriterionKey[] {
  const keys: CriterionKey[] = [];
  if (facts.cgpa) keys.push("cgpa");
  if (facts.backlogs !== undefined) keys.push("backlogs");
  if (facts.branch) keys.push("branch");
  if (facts.attendance !== undefined) keys.push("attendance");
  return keys;
}

// ---------- authority flags ----------

export interface Flags {
  draft: boolean;
  unofficial: boolean;
  outdated: boolean;
  official: boolean;
  correction: boolean;
  latest: boolean;
}

const UNOFFICIAL =
  /unofficial|rumou?r|whatsapp|hearsay|\bheard\b|gossip|allegedly|apparently|supposedly|unverified|unconfirmed|not (?:yet )?(?:confirmed|verified|official)|\b(?:friend|classmate|roommate|senior|seniors|someone|somebody)\b.*\b(?:said|says|say|claims?|told|mentioned|thinks?|believes?|posted|texted)\b|\bclaim(?:s|ed)?\b|\bforum\b|social media|group chat|chat message|\bi think\b|\bmay have\b|\bmight have\b|\bprobably\b|\bpossibly\b|\bmaybe\b|self-reported|\binformal/i;
const DRAFT =
  /\bdraft\b|\bproposed\b|\bproposal\b|tentative|under (?:review|discussion|consideration)|not (?:yet )?(?:approved|finali[sz]ed|in force)|pending approval/i;
const OUTDATED_HARD =
  /superseded by|replaced by|overridden by|\bwithdrawn\b|rescinded|revoked|no longer (?:valid|applicable|in force|applies)|\bexpired\b|\bobsolete\b|\boutdated\b|\barchived\b/i;
const OUTDATED_SOFT = /\bold\b|\bprevious\b|\bearlier\b|\bformer\b|last year/i;
const OFFICIAL =
  /\bofficial(?:ly)?\b|\bfinal\b|\bapproved\b|registrar|\bdean\b|examination (?:cell|office|department|branch)|placement (?:office|cell)|transcript|\bverified\b|\bconfirmed\b|\bcertified\b|university record|\b(?:college|institute|university|campus)(?:'s)?\s+(?:placement\s+)?(?:rules?|regulations?)\b|\bnotified\b|notification|\bcircular\b/i;
const CORRECTION =
  /\bcorrect(?:ion|ions|ed|s)\b|corrigendum|erratum|errata|\bamend(?:s|ed|ment)?\b|\bsupersedes\b|\breplaces\b|\boverrides\b|\bupdates\b|rectif/i;
const LATEST = /\brevised\b|\bupdated\b|\blatest\b|\bamended\b|\brelaxed\b|\blowered\b|\braised\b|\bincreased\b|\breduced\b/i;

export function readFlags(text: string): Flags {
  const correction = CORRECTION.test(text);
  return {
    draft: DRAFT.test(text),
    unofficial: UNOFFICIAL.test(text),
    outdated: OUTDATED_HARD.test(text) || (!correction && OUTDATED_SOFT.test(text)),
    official: OFFICIAL.test(text),
    correction,
    latest: LATEST.test(text),
  };
}

/**
 * Authority score. Higher wins. 0 means "never use as a fact".
 *   0   draft or unofficial
 *   1   outdated
 *   2   plain statement, authority not stated
 *   3   official
 *   +1.5 for a correction, +0.5 for "revised / updated / latest / relaxed / raised"
 */
export function rankOf(flags: Flags): number {
  if (flags.draft || flags.unofficial) return 0;
  if (flags.outdated) return 1;
  let rank = flags.official ? 3 : 2;
  if (flags.correction) rank += 1.5;
  if (flags.latest) rank += 0.5;
  return rank;
}

// ---------- who and what the case is about ----------

const NOT_A_NAME = new Set(
  `Student Students The This That These Those Policy Policies Final Draft Official Unofficial It She He Her His Their They
  Company Drive Minimum Maximum Eligibility Attendance Record Records Correction Corrected There Nobody Everyone Each Any All
  Rumour Rumor Placement Current Updated Revised Latest Old New Earlier Previous Candidate Candidates Applicant Applicants
  Branch Department Semester Transcript Registrar Dean College University Office Cell Note Notice Circular Someone Somebody
  Only If When Who What Which Whether Does Do Is Are Can Will Should Would Has Have Was Were Did Could May Must An A For In
  On Of To And Or But Not No Yes Please Per As At By From With Per According Total Number Active Backlog Backlogs However
  Also Later Today Yesterday Message Email Mail Friend Senior Classmate Hostel Library Cgpa Gpa Both Neither Either Overall
  Academic Exam Examination Result Results Marksheet Report Document Memo Reminder Schedule Interview Venue Date`.split(
    /\s+/,
  ),
);

const COMPANY_PATTERNS = [
  /\b([A-Z][A-Za-z0-9]+)(?:'s|’s)?\s+(?:(?:final|official|draft|old|new|revised|updated|current|latest|placement|recruitment|hiring|campus|eligibility|proposed|earlier|previous)\s+)*(?:policy|drive|criteria|recruitment)\b/g,
  /\b(?:policy|drive|criteria)\s+(?:of|for|at|by)\s+([A-Z][A-Za-z0-9]+)\b/g,
];

export function findCompanies(text: string): string[] {
  const found: string[] = [];
  for (const pattern of COMPANY_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const name = match[1];
      if (name !== undefined && !NOT_A_NAME.has(name) && !found.includes(name)) found.push(name);
    }
  }
  return found;
}

const STUDENT_NAME =
  /\b(?:[Ss]tudent\s+)?([A-Z][a-z]+)(?:'s|’s)?\s+(?:has|have|had|is|was|belongs|holds|maintains|secured|scored|earned|currently|got|does|cleared|studies|CGPA|cgpa|GPA|attendance|record|transcript|marksheet|branch)\b/g;

export function findStudentNames(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(STUDENT_NAME)) {
    const name = match[1];
    if (name !== undefined && !NOT_A_NAME.has(name) && !found.includes(name)) found.push(name);
  }
  return found;
}

/** Removes "Asha's roommate" style mentions, where the name only describes someone else. */
export function withoutRelations(text: string): string {
  return text.replace(
    /\b[A-Z][a-z]+(?:'s|’s)\s+(?:roommate|room-mate|friend|classmate|batchmate|teammate|brother|sister|cousin|senior|junior|mentor|neighbou?r|colleague|partner)\b/g,
    "",
  );
}

export function capitalisedWords(text: string): string[] {
  const words = text.match(/\b[A-Z][a-z]+\b/g) ?? [];
  return words.filter((word) => !NOT_A_NAME.has(word));
}

export function mentions(text: string, name: string): boolean {
  return new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text);
}

export const POLICY_LANGUAGE =
  /\bpolic(?:y|ies)\b|criteri(?:a|on)|\brequires?\b|\brequired\b|requirement|\bmust\b|\bminimum\b|at ?least|cut-?off|\beligib|open to|\bonly\b|\bshould have\b|\bneeds? to\b|not allowed|mandatory/i;

export const GENERIC_STUDENT =
  /\bstudent(?:'s|’s)?\s+(?:has|is|belongs|cgpa|gpa|record|holds|attendance|currently|branch)|\b(?:she|he)\s+(?:has|is|belongs|holds)\b|\b(?:her|his)\s+(?:cgpa|attendance|branch)/i;

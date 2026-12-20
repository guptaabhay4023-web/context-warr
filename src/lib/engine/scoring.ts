// The assignment's scoring formula.
export interface Score {
  decisionPoints: number;
  evidencePoints: number;
  total: number;
  matching: number;
  bestSet: string[];
}

export function evidencePoints(submitted: string[], expected: string[]): { points: number; matching: number } {
  const unique = [...new Set(submitted)];
  const matching = unique.filter((id) => expected.includes(id)).length;
  const denominator = unique.length + expected.length;
  const points = denominator === 0 ? 0 : Math.min(60, (120 * matching) / denominator);
  return { points, matching };
}

/**
 * 40 points for the right decision, plus up to 60 for evidence:
 * 120 x matching IDs / (submitted count + expected count),
 * using the best match among the accepted minimal evidence sets.
 * An invalid answer scores 0.
 */
export function scoreSubmission(args: {
  valid: boolean;
  decisionCorrect: boolean;
  submitted: string[];
  acceptedSets: string[][];
}): Score {
  if (!args.valid) return { decisionPoints: 0, evidencePoints: 0, total: 0, matching: 0, bestSet: [] };
  let best = { points: 0, matching: 0, set: [] as string[] };
  for (const set of args.acceptedSets) {
    const current = evidencePoints(args.submitted, set);
    if (current.points > best.points || best.set.length === 0) best = { ...current, set };
  }
  const decisionPoints = args.decisionCorrect ? 40 : 0;
  const rounded = Math.round(best.points * 100) / 100;
  return {
    decisionPoints,
    evidencePoints: rounded,
    total: Math.round((decisionPoints + rounded) * 100) / 100,
    matching: best.matching,
    bestSet: best.set,
  };
}

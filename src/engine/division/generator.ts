import { divisionFeatures, divisionPairId, divisionWork, type DivisionExercise, type DivisionFeature } from "./arithmetic";
import { divisionPolicy, eligibleDivisionReview, type DivisionExposure, type DivisionFeatureProgress, type DivisionReview, type DivisionSelection } from "./evidence";

interface Candidate {
  readonly exercise: DivisionExercise;
  readonly pair: string;
  readonly features: readonly DivisionFeature[];
}

type PoolName = "ordinary" | "usual" | "one" | "two-digit-start" | "zero";

function isZeroExample(features: readonly DivisionFeature[]) {
  return features.includes("internal-zero") || features.includes("trailing-zero");
}

function buildCatalogue() {
  const pools: Record<PoolName, Candidate[]> = { ordinary: [], usual: [], one: [], "two-digit-start": [], zero: [] };
  for (let divisor = 1; divisor <= 9; divisor++) {
    for (let dividend = Math.ceil(100 / divisor) * divisor; dividend <= 999; dividend += divisor) {
      const exercise = { dividend, divisor };
      const { features, firstBlock } = divisionWork(exercise);
      const candidate = { exercise, features, pair: divisionPairId(exercise) };
      if (divisor === 1) {
        pools.one.push(candidate);
        continue;
      }
      pools.usual.push(candidate);
      if (firstBlock === 2) pools["two-digit-start"].push(candidate);
      if (isZeroExample(features)) pools.zero.push(candidate);
      else if (firstBlock === 1) pools.ordinary.push(candidate);
    }
  }
  return new Map(Object.entries(pools).map(([name, all]) => [name, {
    all,
    byFeature: new Map(divisionFeatures.map((feature) => [feature, all.filter((item) => item.features.includes(feature))])),
  }]));
}

const catalogue = buildCatalogue();

function startIndex(seed: number, ordinal: number, length: number): number {
  let n = (seed + Math.imul(ordinal + 1, 0x9e3779b9)) | 0;
  n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
  n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
  return ((n ^ (n >>> 15)) >>> 0) % length;
}

interface SelectionContext {
  readonly seed: number;
  readonly exposure: DivisionExposure;
  readonly timeZone: string;
  readonly wallTimeReliable: boolean;
  readonly progress: ReadonlyMap<DivisionFeature, DivisionFeatureProgress>;
  readonly order: readonly DivisionSelection[];
  readonly separateFeature?: DivisionFeature;
  readonly seen: Pick<ReadonlySet<string>, "has">;
}

function findCandidate(
  pool: readonly Candidate[], seed: number, ordinal: number, eligible: (item: Candidate) => boolean,
): Candidate | undefined {
  if (!pool.length) return undefined;
  const start = startIndex(seed, ordinal, pool.length);
  for (let index = 0; index < pool.length; index++) {
    const candidate = pool[(start + index) % pool.length]!;
    if (eligible(candidate)) return candidate;
  }
}

export function selectDivisionExercise(context: SelectionContext): DivisionSelection {
  const { seed, exposure, timeZone, wallTimeReliable, progress, order, separateFeature, seen } = context;
  const { ordinal, sessionId } = exposure;
  if (ordinal !== order.length || ordinal >= divisionPolicy.sessionLength) throw new Error("Invalid division selection slot");
  const due = new Map<DivisionFeature, DivisionReview>();
  const ranked = divisionFeatures.map((feature) => {
    const row = progress.get(feature);
    const previous = row?.lastPractice;
    const justPracticed = previous?.sessionId === sessionId && previous.ordinal === ordinal - 1;
    if (row && wallTimeReliable && eligibleDivisionReview(row, exposure, timeZone)) {
      due.set(feature, { previousPractice: row.lastPractice, issuedAt: exposure.at, issuedDay: exposure.day });
    }
    const miss = row?.recent.at(-1)?.firstMismatch;
    const rank = due.has(feature) ? 0 : miss && !justPracticed ? 1 : !row ? 2 : justPracticed ? 4 : 3;
    return { feature, rank, lastPracticeAt: previous?.at ?? 0 };
  });

  const hasTwoDigitStart = order.some((item) => item.features.includes("two-digit-start"));
  const hasZero = order.some((item) => isZeroExample(item.features));
  let poolName: PoolName = "usual";
  if (ordinal === 0) poolName = "ordinary";
  else if (ordinal === 2 && !hasTwoDigitStart) poolName = "two-digit-start";
  else if (ordinal === 3 && !hasZero) poolName = "zero";
  else if (ordinal === 1 && seed % 8 === 0 && ranked.every((item) => item.rank >= 2)) poolName = "one";

  const { all, byFeature } = catalogue.get(poolName)!;
  const used = new Set(order.map((item) => divisionPairId(item.exercise)));
  const freshPair = (item: Candidate) => !used.has(item.pair) && !seen.has(item.pair);
  const separator = separateFeature && findCandidate(all, seed, ordinal,
    (item) => !item.features.includes(separateFeature) && freshPair(item));
  const eligible = (item: Candidate) => freshPair(item) && (!separator || !item.features.includes(separateFeature));
  const targets = ranked.filter(({ feature, rank }) => byFeature.get(feature)!.length && (ordinal > 0 || rank === 0));
  const tieStart = startIndex(seed, ordinal, divisionFeatures.length);
  const tieRank = (feature: DivisionFeature) => (divisionFeatures.indexOf(feature) - tieStart + divisionFeatures.length) % divisionFeatures.length;
  targets.sort((a, b) => a.rank - b.rank || a.lastPracticeAt - b.lastPracticeAt ||
    (a.rank === 1 ? divisionFeatures.indexOf(b.feature) - divisionFeatures.indexOf(a.feature) : tieRank(a.feature) - tieRank(b.feature)));
  let choice: Candidate | undefined;
  let focus: DivisionFeature | null = null;
  for (const { feature } of targets) {
    choice = findCandidate(byFeature.get(feature)!, seed, ordinal, eligible);
    if (choice) {
      focus = feature;
      break;
    }
  }
  choice ??= separator || findCandidate(all, seed, ordinal, freshPair);
  choice ??= findCandidate(all, seed, ordinal, (item) => !used.has(item.pair));
  if (!choice) throw new Error("Empty division selection pool");
  const fresh = !seen.has(choice.pair);
  const reviews: Partial<Record<DivisionFeature, DivisionReview>> = {};
  if (fresh) {
    for (const feature of choice.features) {
      const review = due.get(feature);
      if (review) reviews[feature] = review;
    }
  }
  return { exercise: { ...choice.exercise }, features: [...choice.features], fresh, focus, reviews };
}

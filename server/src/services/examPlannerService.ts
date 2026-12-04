import { getCivilDateParts } from './revisionEngine.js';

export interface ISyllabusInput {
  itemId: string;
  title: string;
  topicId?: string | null;
  weightage: number;
  baseHours: number;
  completedHours: number;
}

export interface IExamPhaseSummary {
  phaseNumber: 1 | 2 | 3 | 4;
  name: string;
  windowLabel: string;
  focusDirective: string;
  isCurrent: boolean;
}

export interface IExamPlanResult {
  daysRemaining: number;
  totalAvailableHours: number;
  totalRequiredHours: number;
  completedHours: number;
  remainingRequiredHours: number;
  feasibilityIndex: number;
  isFeasible: boolean;
  deficitHours: number;
  recommendedExtraMinutesPerDay: number;
  readinessPercentage: number;
  currentPhase: IExamPhaseSummary;
  phases: IExamPhaseSummary[];
  priorityAllocation: Array<{
    itemId: string;
    title: string;
    weightage: number;
    effectiveMastery: number;
    remainingHours: number;
    recommendedDailyMinutes: number;
  }>;
  alertMessage: string | null;
}

/**
 * Deterministic Backward Induction Exam Planning Engine (Master Spec Section 15)
 */
export function computeExamPlan(
  examDate: Date,
  dailyAvailableMinutes: number,
  syllabus: ISyllabusInput[],
  topicMasteryById: Record<string, number> = {},
  timezone: string = 'Asia/Kolkata',
  now: Date = new Date()
): IExamPlanResult {
  const safeDailyMinutes = Math.max(15, dailyAvailableMinutes || 120);

  // Compute civil-day difference in user's local timezone
  const todayParts = getCivilDateParts(now, timezone);
  const examParts = getCivilDateParts(examDate, timezone);
  const todayUtcNoon = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day, 12, 0, 0);
  const examUtcNoon = Date.UTC(examParts.year, examParts.month - 1, examParts.day, 12, 0, 0);
  const rawDays = Math.round((examUtcNoon - todayUtcNoon) / (24 * 60 * 60 * 1000));
  const daysRemaining = Math.max(0, rawDays);

  const totalAvailableHours = Math.round((daysRemaining * (safeDailyMinutes / 60)) * 10) / 10;

  let totalWeightedHours = 0;
  let totalCompletedHours = 0;
  let totalRemainingHours = 0;
  let weightedReadinessNumerator = 0;
  let totalWeight = 0;

  const priorityAllocation = syllabus.map((item) => {
    const weightage = Math.min(5, Math.max(1, Number(item.weightage) || 3));
    const baseHours = Math.max(0.5, Number(item.baseHours) || 4);
    const completed = Math.max(0, Number(item.completedHours) || 0);

    // Normalize weightage around 1.0 (weightage 3 = 1.0x, 5 = 1.4x, 1 = 0.6x)
    const weightMultiplier = 0.4 + weightage * 0.2;

    const linkedMastery =
      item.topicId && typeof topicMasteryById[item.topicId] === 'number'
        ? topicMasteryById[item.topicId]
        : null;

    const progressRatio = Math.min(1, completed / baseHours);
    const effectiveMastery = linkedMastery !== null ? linkedMastery / 100 : progressRatio;

    // Master Spec formula: BaseHours * Weightage * (1.5 - 0.5 * CurrentMastery)
    const requiredForTopic = Math.round(baseHours * weightMultiplier * (1.5 - 0.5 * effectiveMastery) * 10) / 10;
    const remainingForTopic = Math.max(0, Math.round((requiredForTopic - completed) * 10) / 10);

    totalWeightedHours += requiredForTopic;
    totalCompletedHours += completed;
    totalRemainingHours += remainingForTopic;
    weightedReadinessNumerator += effectiveMastery * weightage;
    totalWeight += weightage;

    return {
      itemId: item.itemId,
      title: item.title,
      weightage,
      effectiveMastery: Math.round(effectiveMastery * 100),
      remainingHours: remainingForTopic,
      recommendedDailyMinutes:
        daysRemaining > 0
          ? Math.round((remainingForTopic * 60) / daysRemaining)
          : Math.round(remainingForTopic * 60),
    };
  });

  // Sort allocation by weightage descending, then remaining hours descending
  priorityAllocation.sort((a, b) => b.weightage - a.weightage || b.remainingHours - a.remainingHours);

  const roundedRequired = Math.round(totalRemainingHours * 10) / 10;
  const feasibilityIndex =
    roundedRequired > 0
      ? Math.round((totalAvailableHours / roundedRequired) * 100) / 100
      : 2.0;

  const isFeasible = feasibilityIndex >= 1.0;
  const deficitHours = isFeasible ? 0 : Math.round((roundedRequired - totalAvailableHours) * 10) / 10;
  const recommendedExtraMinutesPerDay =
    !isFeasible && daysRemaining > 0
      ? Math.ceil((deficitHours * 60) / daysRemaining)
      : !isFeasible
      ? Math.ceil(deficitHours * 60)
      : 0;

  const readinessPercentage =
    totalWeight > 0
      ? Math.min(100, Math.round((weightedReadinessNumerator / totalWeight) * 100))
      : 0;

  let activePhaseNum: 1 | 2 | 3 | 4 = 1;
  if (daysRemaining <= 2) {
    activePhaseNum = 4;
  } else if (daysRemaining <= 7) {
    activePhaseNum = 3;
  } else if (daysRemaining <= 21) {
    activePhaseNum = 2;
  } else {
    activePhaseNum = 1;
  }

  const phases: IExamPhaseSummary[] = [
    {
      phaseNumber: 1,
      name: 'Deep Ingestion',
      windowLabel: 'Today to T-21 days',
      focusDirective: 'New topic learning, Concept Lab mastery notes, and Day 2/4 spaced revisions.',
      isCurrent: activePhaseNum === 1,
    },
    {
      phaseNumber: 2,
      name: 'Consolidation',
      windowLabel: 'T-21 to T-7 days',
      focusDirective: 'Zero new topics. Clear Day 7 spaced revisions, heavy practice, and Mistake Vault drills.',
      isCurrent: activePhaseNum === 2,
    },
    {
      phaseNumber: 3,
      name: 'High-Fidelity Simulation',
      windowLabel: 'T-7 to T-2 days',
      focusDirective: 'Full-length timed mock exams and high-weightage active retrieval drills.',
      isCurrent: activePhaseNum === 3,
    },
    {
      phaseNumber: 4,
      name: 'Taper & Mental Priming',
      windowLabel: 'T-2 days to Exam Day',
      focusDirective: 'Light formula/invariant recall and high-yield summary review only.',
      isCurrent: activePhaseNum === 4,
    },
  ];

  const currentPhase = phases.find((p) => p.isCurrent) || phases[0];

  const alertMessage = !isFeasible
    ? `Syllabus unachievable at current daily pace. Deficit: ${deficitHours}h. Increase daily study by +${recommendedExtraMinutesPerDay} mins or descope low-weightage items.`
    : null;

  return {
    daysRemaining,
    totalAvailableHours,
    totalRequiredHours: Math.round(totalWeightedHours * 10) / 10,
    completedHours: Math.round(totalCompletedHours * 10) / 10,
    remainingRequiredHours: roundedRequired,
    feasibilityIndex,
    isFeasible,
    deficitHours,
    recommendedExtraMinutesPerDay,
    readinessPercentage,
    currentPhase,
    phases,
    priorityAllocation,
    alertMessage,
  };
}

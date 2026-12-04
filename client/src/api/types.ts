export type TopicLifecycleStatus = 'NOT_STARTED' | 'LEARNING' | 'ASSESSED' | 'RETAINED' | 'MASTERED';

export interface ITopic {
  _id: string;
  subjectId: string;
  name: string;
  slug: string;
  lifecycleStatus: TopicLifecycleStatus;
  masteryScore: number;
  comprehensionScore: number;
  applicationScore: number;
  retentionScore: number;
  consistencyScore: number;
  stabilityDays: number;
  totalStudyMinutes: number;
  revisionCycleCount: number;
  nextRevisionDueDate?: string;
  decayRisk: boolean;
  lastStudiedAt?: string;
  lastRevisedAt?: string;
}

export interface ISubject {
  _id: string;
  name: string;
  description?: string;
  color: string;
  icon?: string;
  order: number;
  topics: ITopic[];
}

export interface IConceptLab {
  _id: string;
  topicId: string;
  intuition: string;
  complexity: {
    time: string;
    space: string;
    explanation: string;
  };
  codeSnippets: Array<{
    language: string;
    title: string;
    code: string;
  }>;
  personalNotes: string;
  tags: string[];
}

export interface IQuestion {
  questionId: string;
  type: 'MCQ' | 'OUTPUT_PREDICTION' | 'DEBUGGING' | 'CONCEPTUAL' | 'CODING';
  prompt: string;
  codeSnippet?: string;
  options?: string[];
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  // Educational data available strictly post-submission:
  correctAnswer?: string;
  explanation?: string;
  distractorExplanations?: Record<string, string>;
}

export interface IEvaluatedAnswer {
  questionId: string;
  userAnswer: string;
  isCorrect: boolean;
  correctAnswer: string;
  explanation: string;
  distractorExplanations?: Record<string, string>;
}

export interface IQuiz {
  _id: string;
  topicId: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  questions: IQuestion[];
}

export interface IRevisionSchedule {
  _id: string;
  topicId: {
    _id: string;
    name: string;
    slug: string;
    lifecycleStatus: TopicLifecycleStatus;
    masteryScore: number;
    stabilityDays: number;
  };
  targetIntervalIndex: number;
  scheduledDate: string;
  status: 'PENDING' | 'OVERDUE' | 'COMPLETED' | 'MISSED';
}

export interface IScheduledStudyBlock {
  _id: string;
  date: string;
  name: string;
  startTime: string;
  endTime: string;
  type: 'LEARNING' | 'REVISION' | 'EXAM_PREP' | 'PROJECT';
  plannedMinutes: number;
  actualMinutesLogged: number;
  activeFocusMinutes: number;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED' | 'RESCHEDULED';
  allocatedTopicId?: {
    _id: string;
    name: string;
    slug: string;
    lifecycleStatus: TopicLifecycleStatus;
  };
}

export interface IMistake {
  _id: string;
  topicId: {
    _id: string;
    name: string;
    slug: string;
  };
  origin: string;
  prompt: string;
  codeSnippet?: string;
  userErroneousAnswer: string;
  correctAnswer: string;
  explanation: string;
  rootCause: string;
  oneLineRule: string;
  recurrenceCount: number;
  status: 'ACTIVE' | 'PROBATION' | 'RESOLVED';
  consecutivePasses: number;
}

export type DiagnosticQuestionType =
  | 'MCQ'
  | 'TRUE_FALSE'
  | 'OUTPUT_PREDICTION'
  | 'COMPLEXITY'
  | 'DEBUGGING'
  | 'STRUCTURED_CONCEPTUAL';

export type CanonicalComplexity =
  | 'O(1)'
  | 'O(log N)'
  | 'O(N)'
  | 'O(N log N)'
  | 'O(N^2)'
  | 'O(2^N)'
  | 'O(N!)';

export const CANONICAL_COMPLEXITIES: CanonicalComplexity[] = [
  'O(1)',
  'O(log N)',
  'O(N)',
  'O(N log N)',
  'O(N^2)',
  'O(2^N)',
  'O(N!)',
];

export interface IPublicDiagnosticQuestion {
  questionId: string;
  type: DiagnosticQuestionType;
  prompt: string;
  codeSnippet?: string;
  options?: Array<{ optionId: string; text: string }>;
  normalization?: string;
  targetMetric?: string;
  debuggingOptions?: Array<{ fixId: string; description: string }>;
  assertions?: Array<{ assertionId: string; text: string }>;
  difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
  buggyCode?: string;
}

export type DiagnosticAnswerSubmission =
  | { questionId: string; type: 'MCQ'; selectedOptionId: string; timeSpentSeconds?: number }
  | { questionId: string; type: 'TRUE_FALSE'; userBoolean: boolean; timeSpentSeconds?: number }
  | { questionId: string; type: 'OUTPUT_PREDICTION'; userOutput: string; timeSpentSeconds?: number }
  | { questionId: string; type: 'COMPLEXITY'; selectedComplexity: CanonicalComplexity; timeSpentSeconds?: number }
  | { questionId: string; type: 'DEBUGGING'; selectedFixId: string; timeSpentSeconds?: number }
  | { questionId: string; type: 'STRUCTURED_CONCEPTUAL'; selectedAssertionIds: string[]; timeSpentSeconds?: number };

export type IDiagnosticAnswerSubmission = DiagnosticAnswerSubmission;

export function buildDiagnosticSubmission(
  questions: IPublicDiagnosticQuestion[],
  answers: Record<string, any>
): DiagnosticAnswerSubmission[] {
  return questions.map((q) => {
    const raw = answers[q.questionId];

    switch (q.type) {
      case 'MCQ':
        return {
          questionId: q.questionId,
          type: 'MCQ',
          selectedOptionId: typeof raw === 'string' ? raw.trim() : String(raw ?? ''),
        };

      case 'TRUE_FALSE':
        return {
          questionId: q.questionId,
          type: 'TRUE_FALSE',
          userBoolean: typeof raw === 'boolean' ? raw : String(raw).toLowerCase() === 'true',
        };

      case 'OUTPUT_PREDICTION':
        return {
          questionId: q.questionId,
          type: 'OUTPUT_PREDICTION',
          userOutput: typeof raw === 'string' ? raw : String(raw ?? ''),
        };

      case 'COMPLEXITY':
        return {
          questionId: q.questionId,
          type: 'COMPLEXITY',
          selectedComplexity: raw as CanonicalComplexity,
        };

      case 'DEBUGGING':
        return {
          questionId: q.questionId,
          type: 'DEBUGGING',
          selectedFixId: typeof raw === 'string' ? raw.trim() : String(raw ?? ''),
        };

      case 'STRUCTURED_CONCEPTUAL': {
        const ids = Array.isArray(raw)
          ? raw
          : typeof raw === 'string' && raw.trim()
          ? [raw.trim()]
          : [];
        return {
          questionId: q.questionId,
          type: 'STRUCTURED_CONCEPTUAL',
          selectedAssertionIds: ids,
        };
      }

      default:
        throw new Error(`Unsupported diagnostic question type: ${(q as any).type}`);
    }
  });
}

export interface IDiagnosticEvaluation {
  questionId: string;
  type: DiagnosticQuestionType;
  isCorrect: boolean;
  timeSpentSeconds?: number;
  userAnswer?: string;
  correctAnswer?: string;
  submittedOptionId?: string;
  correctOptionId?: string;
  submittedBoolean?: boolean;
  correctBoolean?: boolean;
  submittedOutput?: string;
  expectedOutput?: string;
  submittedComplexity?: string;
  expectedComplexity?: string;
  submittedFixId?: string;
  correctFixId?: string;
  submittedAssertionIds?: string[];
  correctAssertionIds?: string[];
  explanation?: string;
}

export interface IRevisionDiagnosticResponse {
  revisionId: string;
  targetIntervalIndex: number;
  topic?: {
    id: string;
    name: string;
    slug?: string;
    stabilityDays?: number;
  };
  questions: IPublicDiagnosticQuestion[];
}

export interface IRevisionSubmitResponse {
  completedRevision?: any;
  isPassing: boolean;
  correctCount: number;
  totalQuestions: number;
  scorePercentage: number;
  evaluations: IDiagnosticEvaluation[];
  topicStatus: TopicLifecycleStatus;
  masteryScore: number;
  stabilityDays: number;
  nextIntervalDays: number;
  nextIntervalIndex?: number;
  nextDueDate?: string;
  nextRevision?: {
    _id?: string;
    scheduledDate?: string | Date;
  };
}

export type SpacedAlgorithmType = 'RULE_2_4_7' | 'SM_2' | 'FSRS';
export type MissedBlockStrategy = 'PROMPT' | 'AUTO_PUSH';

export interface IUserProfile {
  _id?: string;
  id?: string;
  email: string;
  name: string;
  timezone: string;
  roles?: string[];
  preferences: {
    quietHours: { start: string; end: string };
    notifications: { email: boolean; telegram: boolean; webPush: boolean };
    spacedAlgorithm: SpacedAlgorithmType;
    missedBlockStrategy: MissedBlockStrategy;
  };
}

export interface IRoutineBlock {
  blockId: string;
  name: string;
  startTime: string;
  endTime: string;
  blockType: 'STUDY' | 'REVISION' | 'CONTEST' | 'PROJECT';
  targetSubjectId?: string | null;
}

export interface ITimetableRoutine {
  _id: string;
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  blocks: IRoutineBlock[];
}

export interface ISyllabusItem {
  itemId: string;
  title: string;
  topicId?: string | null;
  weightage: number;
  baseHours: number;
  completedHours: number;
}

export interface IMockExamLog {
  logId: string;
  title: string;
  date: string;
  scorePercentage: number;
  notes?: string;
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

export interface IExam {
  _id: string;
  title: string;
  description?: string;
  examDate: string;
  dailyAvailableMinutes: number;
  targetScore: number;
  status: 'PLANNING' | 'ACTIVE' | 'COMPLETED';
  syllabus: ISyllabusItem[];
  mockLogs: IMockExamLog[];
  plan: IExamPlanResult;
}

export type ContestPlatform = 'LEETCODE' | 'CODEFORCES' | 'ATCODER' | 'HACKERRANK' | 'OTHER';

export interface IUpsolveProblem {
  problemId: string;
  title: string;
  problemUrl?: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  topicId?: any;
  status: 'PENDING' | 'UPSOLVED';
  mistakeId?: string | null;
  resolutionNotes?: string;
  resolvedAt?: string;
}

export interface IContest {
  _id: string;
  platform: ContestPlatform;
  contestName: string;
  contestDate: string;
  rank?: number;
  ratingBefore: number;
  ratingAfter: number;
  problemsAttempted: number;
  problemsSolved: number;
  notes?: string;
  upsolveProblems: IUpsolveProblem[];
}

export interface IUpsolveQueueItem extends IUpsolveProblem {
  contestId: string;
  contestName: string;
  platform: ContestPlatform;
  contestDate: string;
}

export interface IProjectTask {
  taskId: string;
  title: string;
  completed: boolean;
  loggedMinutes: number;
}

export interface IProjectMilestone {
  milestoneId: string;
  title: string;
  dueDate?: string | null;
  linkedTopicId?: any;
  prUrl?: string;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE';
  evidenceCredited: boolean;
  tasks: IProjectTask[];
}

export interface IProject {
  _id: string;
  title: string;
  description: string;
  repoUrl?: string;
  status: 'PLANNING' | 'IN_PROGRESS' | 'COMPLETED';
  milestones: IProjectMilestone[];
  updatedAt?: string;
}

export interface IInAppNotification {
  id: string;
  type: 'REVISION_DUE' | 'SESSION_MISSED' | 'EXAM_PACE_ALERT' | 'CONTEST_UPSOLVE';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  title: string;
  message: string;
  actionPath: string;
  createdAt: string;
}


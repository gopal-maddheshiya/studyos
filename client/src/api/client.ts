import type {
  ISubject,
  ITopic,
  IConceptLab,
  IQuiz,
  IRevisionSchedule,
  IScheduledStudyBlock,
  IMistake,
  IEvaluatedAnswer,
  IRevisionDiagnosticResponse,
  IRevisionSubmitResponse,
  IDiagnosticAnswerSubmission,
  IUserProfile,
  ITimetableRoutine,
  IRoutineBlock,
  IExam,
  IContest,
  IUpsolveQueueItem,
  IProject,
  IInAppNotification,
} from './types.js';

const API_BASE = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5001/api/v1';

let refreshPromise: Promise<boolean> | null = null;

async function doRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function fetchJson<T>(url: string, options?: RequestInit, isRetry = false): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    credentials: 'include',
  });

  if (res.status === 401 && !isRetry && !url.startsWith('/auth/')) {
    const refreshed = await doRefresh();
    if (refreshed) {
      return fetchJson<T>(url, options, true);
    }
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `HTTP error ${res.status}`);
  }

  const json = await res.json();
  return json.data;
}

export const api = {
  // Auth
  register: async (data: { email: string; password: string; name: string; timezone?: string }) => {
    return fetchJson<{ user: IUserProfile; accessToken: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  login: async (email: string, password: string) => {
    return fetchJson<{ user: IUserProfile; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  getMe: async () => {
    return fetchJson<{ user: IUserProfile }>('/auth/me');
  },

  updateMe: async (data: {
    name?: string;
    timezone?: string;
    preferences?: Partial<IUserProfile['preferences']>;
  }) => {
    return fetchJson<{ user: IUserProfile }>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  exportUserData: async () => {
    return fetchJson<any>('/auth/export');
  },

  changePassword: async (currentPassword: string, newPassword: string) => {
    return fetchJson<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  deleteAccount: async (password: string) => {
    return fetchJson<{ message: string }>('/auth/me', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    });
  },

  logout: async () => {
    return fetchJson<{ message: string }>('/auth/logout', { method: 'POST' });
  },

  refresh: async () => {
    return fetchJson<{ message: string }>('/auth/refresh', { method: 'POST' });
  },

  // Seed demo data
  seedStarterData: async () => {
    return fetchJson<{ message: string }>('/seed/starter-data', { method: 'POST' });
  },

  // Subjects & Topics
  getSubjects: async () => {
    return fetchJson<{ subjects: ISubject[] }>('/subjects');
  },

  createSubject: async (data: { name: string; color?: string; description?: string }) => {
    return fetchJson<{ subject: ISubject }>('/subjects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  createTopic: async (data: { subjectId: string; name: string }) => {
    return fetchJson<{ topic: ITopic; conceptLab: IConceptLab }>('/topics', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteSubject: async (subjectId: string) => {
    return fetchJson<{ deletedId: string }>(`/subjects/${subjectId}`, { method: 'DELETE' });
  },

  deleteTopic: async (topicId: string) => {
    return fetchJson<{ deletedId: string }>(`/topics/${topicId}`, { method: 'DELETE' });
  },

  getTopicLab: async (topicId: string) => {
    return fetchJson<{
      topic: ITopic;
      conceptLab: IConceptLab;
      mistakes: IMistake[];
      evidence: any;
    }>(`/topics/${topicId}/lab`);
  },

  updateTopicLab: async (
    topicId: string,
    data: { intuition?: string; personalNotes?: string; codeSnippets?: any[]; complexity?: any }
  ) => {
    return fetchJson<{ conceptLab: IConceptLab }>(`/topics/${topicId}/lab`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // Study Sessions
  startSession: async (topicId: string, timetableBlockId?: string) => {
    return fetchJson<{ sessionId: string; heartbeatIntervalSeconds: number }>('/sessions/start', {
      method: 'POST',
      body: JSON.stringify({
        topicId,
        ...(timetableBlockId && { timetableBlockId, wasPlanned: true }),
      }),
    });
  },

  sendHeartbeat: async (sessionId: string) => {
    return fetchJson<{ activeFocusMinutes: number }>(`/sessions/${sessionId}/heartbeat`, {
      method: 'POST',
    });
  },

  finishSession: async (sessionId: string, sessionNotes?: string) => {
    return fetchJson<{
      promptQuiz: boolean;
      promotedToLearning: boolean;
      topicStatus: string;
      masteryScore: number;
    }>(`/sessions/${sessionId}/finish`, {
      method: 'POST',
      body: JSON.stringify({ sessionNotes }),
    });
  },

  // Quizzes
  generateQuiz: async (topicId: string, difficulty?: string) => {
    return fetchJson<{ quiz: IQuiz }>('/quizzes/generate', {
      method: 'POST',
      body: JSON.stringify({ topicId, difficulty }),
    });
  },

  submitQuiz: async (quizId: string, answers: Array<{ questionId: string; userAnswer: string; timeSpentSeconds: number }>) => {
    return fetchJson<{
      scorePercentage: number;
      correctCount: number;
      totalQuestions: number;
      newMistakesCount: number;
      topicStatus: string;
      masteryScore: number;
      scheduledRevision?: any;
      evaluations?: IEvaluatedAnswer[];
    }>(`/quizzes/${quizId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    });
  },

  // Revisions
  getDueRevisions: async () => {
    return fetchJson<{ revisions: IRevisionSchedule[]; count: number }>('/revisions/due');
  },

  getRevisionDiagnostic: async (revisionId: string) => {
    return fetchJson<IRevisionDiagnosticResponse>(`/revisions/${revisionId}/diagnostic`);
  },

  submitRevision: async (
    revisionId: string,
    answers: IDiagnosticAnswerSubmission[],
    recallRating?: number
  ) => {
    return fetchJson<IRevisionSubmitResponse>(`/revisions/${revisionId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers, recallRating }),
    });
  },

  // Timetable
  getDailyPlan: async (dateStr?: string) => {
    return fetchJson<{
      date: string;
      blocks: IScheduledStudyBlock[];
      missedBlocks: IScheduledStudyBlock[];
      burnoutAlert?: { triggered: boolean; message: string } | null;
      planVsReality: {
        plannedMinutes: number;
        actualMinutes: number;
        adherenceRatio: number;
      };
    }>(`/timetable/daily${dateStr ? `?date=${dateStr}` : ''}`);
  },

  updateStudyBlock: async (blockId: string, updates: { status?: string; activeFocusMinutes?: number }) => {
    return fetchJson<{ block: IScheduledStudyBlock }>(`/timetable/blocks/${blockId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  getRoutines: async () => {
    return fetchJson<{ routines: ITimetableRoutine[] }>('/timetable/routines');
  },

  updateDayRoutine: async (dayOfWeek: number, blocks: IRoutineBlock[]) => {
    return fetchJson<{ routine: ITimetableRoutine }>(`/timetable/routines/${dayOfWeek}`, {
      method: 'PUT',
      body: JSON.stringify({ blocks }),
    });
  },

  // Mistakes
  getMistakes: async (filter?: { rootCause?: string; status?: string }) => {
    const params = new URLSearchParams();
    if (filter?.rootCause) params.append('rootCause', filter.rootCause);
    if (filter?.status) params.append('status', filter.status);
    return fetchJson<{ mistakes: IMistake[]; stats: any }>(`/mistakes?${params.toString()}`);
  },

  createMistake: async (data: {
    topicId: string;
    origin?: string;
    prompt: string;
    codeSnippet?: string;
    userErroneousAnswer?: string;
    correctAnswer: string;
    explanation?: string;
    rootCause: string;
    oneLineRule: string;
  }) => {
    return fetchJson<{ mistake: IMistake }>('/mistakes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  drillMistake: async (mistakeId: string, passed: boolean) => {
    return fetchJson<{ mistake: IMistake; isResolved: boolean }>(`/mistakes/${mistakeId}/drill`, {
      method: 'POST',
      body: JSON.stringify({ passed }),
    });
  },

  // Analytics
  getAnalytics: async () => {
    return fetchJson<{
      totalFocusHours: number;
      totalTopics: number;
      retrievalResilience: number;
      lifecycleCounts: Record<string, number>;
      mistakeLiquidationRate: number;
      unresolvedMistakesCount: number;
      subjectHealth?: Array<{
        subjectId: string;
        name: string;
        color: string;
        topicCount: number;
        avgMastery: number;
        coveragePct: number;
        overdueRevisionDebt: number;
      }>;
      trajectory: {
        currentMastered: number;
        projected1YearBaseline: number;
        projected1YearDisciplined: number;
        projected1YearDecayDanger: number;
        keyLever: string;
      };
    }>('/analytics/overview');
  },

  // Exams
  getExams: async () => {
    return fetchJson<{ exams: IExam[] }>('/exams');
  },

  createExam: async (data: {
    title: string;
    description?: string;
    examDate: string;
    dailyAvailableMinutes: number;
    targetScore?: number;
    syllabus: Array<{
      itemId?: string;
      title: string;
      topicId?: string | null;
      weightage: number;
      baseHours: number;
      completedHours?: number;
    }>;
  }) => {
    return fetchJson<{ exam: IExam }>('/exams', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateExam: async (examId: string, data: Partial<IExam>) => {
    return fetchJson<{ exam: IExam }>(`/exams/${examId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  logMockExam: async (examId: string, data: { title: string; scorePercentage: number; notes?: string }) => {
    return fetchJson<{ exam: IExam }>(`/exams/${examId}/mocks`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteExam: async (examId: string) => {
    return fetchJson<{ deletedId: string }>(`/exams/${examId}`, { method: 'DELETE' });
  },

  // Contests & Upsolve Queue
  getContests: async () => {
    return fetchJson<{
      contests: IContest[];
      upsolveQueue: IUpsolveQueueItem[];
      stats: {
        totalContests: number;
        netRatingDelta: number;
        solveRate: number;
        pendingUpsolveCount: number;
      };
    }>('/contests');
  },

  createContest: async (data: {
    platform: string;
    contestName: string;
    contestDate?: string;
    rank?: number;
    ratingBefore?: number;
    ratingAfter?: number;
    problemsAttempted?: number;
    problemsSolved?: number;
    notes?: string;
    upsolveProblems?: Array<{
      title: string;
      problemUrl?: string;
      difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
      topicId?: string | null;
    }>;
  }) => {
    return fetchJson<{ contest: IContest }>('/contests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  resolveUpsolveProblem: async (
    contestId: string,
    problemId: string,
    data: {
      topicId?: string;
      resolutionNotes?: string;
      logMistake?: {
        rootCause: string;
        oneLineRule: string;
        userErroneousAnswer?: string;
        correctAnswer?: string;
      };
    }
  ) => {
    return fetchJson<{ contest: IContest; mistake: IMistake | null; updatedTopic: ITopic | null }>(
      `/contests/${contestId}/upsolve/${problemId}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  },

  deleteContest: async (contestId: string) => {
    return fetchJson<{ deletedId: string }>(`/contests/${contestId}`, { method: 'DELETE' });
  },

  // Projects
  getProjects: async () => {
    return fetchJson<{ projects: IProject[] }>('/projects');
  },

  createProject: async (data: {
    title: string;
    description?: string;
    repoUrl?: string;
    milestones?: Array<{
      title: string;
      dueDate?: string;
      linkedTopicId?: string | null;
      prUrl?: string;
      tasks?: Array<{ title: string; completed?: boolean; loggedMinutes?: number }>;
    }>;
  }) => {
    return fetchJson<{ project: IProject }>('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateProject: async (projectId: string, data: Partial<IProject>) => {
    return fetchJson<{ project: IProject; creditedTopics: ITopic[] }>(`/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteProject: async (projectId: string) => {
    return fetchJson<{ deletedId: string }>(`/projects/${projectId}`, { method: 'DELETE' });
  },

  // Notifications
  getNotifications: async () => {
    return fetchJson<{
      notifications: IInAppNotification[];
      count: number;
      inQuietHours: boolean;
      quietHours: { start: string; end: string };
    }>('/notifications');
  },
};

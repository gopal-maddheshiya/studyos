import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { Contest } from '../models/Contest.js';
import { Topic } from '../models/Topic.js';
import { Mistake, RootCauseCategory } from '../models/Mistake.js';
import { authMiddleware } from '../middlewares/auth.js';
import { calculateTopicMastery } from '../services/evidenceScoring.js';

export const contestRouter = Router();

contestRouter.use(authMiddleware);

const VALID_PLATFORMS = ['LEETCODE', 'CODEFORCES', 'ATCODER', 'HACKERRANK', 'OTHER'];
const VALID_ROOT_CAUSES: RootCauseCategory[] = [
  'CONCEPTUAL_GAP',
  'EDGE_CASE_BLINDNESS',
  'EXECUTION_SLIP',
  'TIME_COMPLEXITY_EXCEEDED',
  'PATTERN_MISIDENTIFICATION',
];

// 1. Get Contests + Rating Summary + Pending Upsolving Queue
contestRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const contests = await Contest.find({ userId })
      .populate('upsolveProblems.topicId', 'name slug lifecycleStatus masteryScore')
      .sort({ contestDate: -1 });

    const upsolveQueue = contests.flatMap((c) =>
      c.upsolveProblems
        .filter((p) => p.status === 'PENDING')
        .map((p) => ({
          contestId: c._id,
          contestName: c.contestName,
          platform: c.platform,
          contestDate: c.contestDate,
          ...((p as any).toObject ? (p as any).toObject() : p),
        }))
    );

    const totalContests = contests.length;
    const netRatingDelta = contests.reduce((sum, c) => sum + ((c.ratingAfter || 0) - (c.ratingBefore || 0)), 0);
    const totalAttempted = contests.reduce((sum, c) => sum + (c.problemsAttempted || 0), 0);
    const totalSolved = contests.reduce((sum, c) => sum + (c.problemsSolved || 0), 0);
    const solveRate = totalAttempted > 0 ? Math.round((totalSolved / totalAttempted) * 100) : 0;

    res.json({
      success: true,
      data: {
        contests,
        upsolveQueue,
        stats: {
          totalContests,
          netRatingDelta,
          solveRate,
          pendingUpsolveCount: upsolveQueue.length,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// 2. Log a Contest & Auto-Inject Unsolved Problems into Upsolving Queue
contestRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const {
      platform,
      contestName,
      contestDate,
      rank,
      ratingBefore,
      ratingAfter,
      problemsAttempted,
      problemsSolved,
      notes,
      upsolveProblems,
    } = req.body;

    if (!platform || !VALID_PLATFORMS.includes(platform) || !contestName) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Valid platform and contestName are required.' },
      });
    }

    const rawUpsolve = Array.isArray(upsolveProblems) ? upsolveProblems : [];
    const topicIds = [...new Set(rawUpsolve.map((p: any) => p?.topicId).filter(Boolean))];
    if (topicIds.length > 0) {
      const ownedCount = await Topic.countDocuments({ _id: { $in: topicIds }, userId });
      if (ownedCount !== topicIds.length) {
        return res.status(404).json({
          success: false,
          error: { code: 'TOPIC_NOT_FOUND', message: 'One or more referenced topics do not exist.' },
        });
      }
    }

    const normalizedUpsolve = rawUpsolve
      .filter((p: any) => p && p.title && String(p.title).trim().length > 0)
      .map((p: any) => ({
        problemId: p.problemId || `prob_${crypto.randomUUID().slice(0, 8)}`,
        title: String(p.title).trim(),
        problemUrl: p.problemUrl ? String(p.problemUrl).trim() : '',
        difficulty: ['EASY', 'MEDIUM', 'HARD'].includes(p.difficulty) ? p.difficulty : 'MEDIUM',
        topicId: p.topicId || null,
        status: 'PENDING' as const,
      }));

    const contest = await Contest.create({
      userId,
      platform,
      contestName: String(contestName).trim(),
      contestDate: contestDate ? new Date(contestDate) : new Date(),
      rank: rank ? Number(rank) : undefined,
      ratingBefore: Number(ratingBefore) || 1500,
      ratingAfter: Number(ratingAfter) || 1500,
      problemsAttempted: Math.max(0, Number(problemsAttempted) || 0),
      problemsSolved: Math.max(0, Number(problemsSolved) || 0),
      notes: notes || '',
      upsolveProblems: normalizedUpsolve,
    });

    res.status(201).json({ success: true, data: { contest } });
  } catch (err) {
    next(err);
  }
});

// 3. Resolve an Upsolve Problem -> Optionally Log Mistake & Boost Topic Application Evidence
contestRouter.post('/:id/upsolve/:problemId/resolve', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { id, problemId } = req.params;
    const { topicId, resolutionNotes, logMistake } = req.body;

    const contest = await Contest.findOne({ _id: id, userId });
    if (!contest) {
      return res.status(404).json({
        success: false,
        error: { code: 'CONTEST_NOT_FOUND', message: 'Contest not found.' },
      });
    }

    const problem = contest.upsolveProblems.find((p) => p.problemId === problemId);
    if (!problem) {
      return res.status(404).json({
        success: false,
        error: { code: 'PROBLEM_NOT_FOUND', message: 'Upsolve problem not found in contest.' },
      });
    }

    const targetTopicId = topicId || problem.topicId?.toString();
    let topic = null;
    if (targetTopicId) {
      topic = await Topic.findOne({ _id: targetTopicId, userId });
      if (!topic) {
        return res.status(404).json({
          success: false,
          error: { code: 'TOPIC_NOT_FOUND', message: 'Referenced topic not found.' },
        });
      }
      problem.topicId = topic._id;
    }

    let createdMistake = null;
    if (logMistake && topic) {
      const rootCause: RootCauseCategory = VALID_ROOT_CAUSES.includes(logMistake.rootCause)
        ? logMistake.rootCause
        : 'PATTERN_MISIDENTIFICATION';

      createdMistake = await Mistake.create({
        userId,
        topicId: topic._id,
        origin: 'CONTEST',
        prompt: `${contest.contestName}: ${problem.title}`,
        userErroneousAnswer: logMistake.userErroneousAnswer || 'Unsolved during live contest window',
        correctAnswer: logMistake.correctAnswer || resolutionNotes || 'Accepted upsolve solution',
        explanation: resolutionNotes || 'Resolved via Contest Upsolving Protocol',
        rootCause,
        oneLineRule: logMistake.oneLineRule || `Review pattern recognition for ${problem.title}`,
        recurrenceCount: 1,
        status: 'ACTIVE',
      });
      problem.mistakeId = createdMistake._id;
    }

    // Cross-pollinate application score when problem upsolved for a topic
    if (topic && problem.status !== 'UPSOLVED') {
      const points = problem.difficulty === 'HARD' ? 15 : problem.difficulty === 'MEDIUM' ? 10 : 6;
      topic.applicationScore = Math.min(100, topic.applicationScore + points);

      const unresolvedMistakeCount = await Mistake.countDocuments({
        topicId: topic._id,
        userId,
        status: { $ne: 'RESOLVED' },
      });

      const evidence = calculateTopicMastery(topic.lifecycleStatus, {
        comprehensionScore: topic.comprehensionScore,
        applicationScore: topic.applicationScore,
        retentionScore: topic.retentionScore,
        consistencyScore: topic.consistencyScore,
        stabilityDays: topic.stabilityDays,
        totalStudyMinutes: topic.totalStudyMinutes,
        revisionCycleCount: topic.revisionCycleCount,
        unresolvedMistakeCount,
      });

      if (evidence.statusChanged) {
        topic.lifecycleStatus = evidence.newStatus;
      }
      topic.masteryScore = evidence.masteryScore;
      await topic.save();
    }

    problem.status = 'UPSOLVED';
    problem.resolutionNotes = resolutionNotes ? String(resolutionNotes) : '';
    problem.resolvedAt = new Date();
    await contest.save();

    res.json({
      success: true,
      data: {
        contest,
        mistake: createdMistake,
        updatedTopic: topic,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 4. Delete Contest
contestRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await Contest.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: { code: 'CONTEST_NOT_FOUND', message: 'Contest not found.' },
      });
    }
    res.json({ success: true, data: { deletedId: deleted._id } });
  } catch (err) {
    next(err);
  }
});

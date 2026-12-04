import { Router, Request, Response, NextFunction } from 'express';
import { RevisionSchedule } from '../models/RevisionSchedule.js';
import { ScheduledStudyBlock } from '../models/ScheduledStudyBlock.js';
import { Exam } from '../models/Exam.js';
import { Contest } from '../models/Contest.js';
import { User } from '../models/User.js';
import { authMiddleware } from '../middlewares/auth.js';
import { getCivilDateParts } from '../services/revisionEngine.js';
import { computeExamPlan } from '../services/examPlannerService.js';

export const notificationRouter = Router();

notificationRouter.use(authMiddleware);

export interface IInAppNotification {
  id: string;
  type: 'REVISION_DUE' | 'SESSION_MISSED' | 'EXAM_PACE_ALERT' | 'CONTEST_UPSOLVE';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  title: string;
  message: string;
  actionPath: string;
  createdAt: string;
}

function isWithinQuietHours(now: Date, timezone: string, startHHMM: string, endHHMM: string): boolean {
  try {
    const parts = getCivilDateParts(now, timezone);
    const currentMins = parts.hour * 60 + parts.minute;
    const [sh, sm] = startHHMM.split(':').map(Number);
    const [eh, em] = endHHMM.split(':').map(Number);
    const startMins = (sh || 22) * 60 + (sm || 0);
    const endMins = (eh || 7) * 60 + (em || 30);

    if (startMins <= endMins) {
      return currentMins >= startMins && currentMins <= endMins;
    }
    // Wraps across midnight (e.g. 22:00 to 07:30)
    return currentMins >= startMins || currentMins <= endMins;
  } catch {
    return false;
  }
}

notificationRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const now = new Date();
    const user = await User.findById(userId).select('timezone preferences');
    const timezone = user?.timezone || req.user?.timezone || 'Asia/Kolkata';

    const quietHours = user?.preferences?.quietHours || { start: '22:00', end: '07:30' };
    const inQuietHours = isWithinQuietHours(now, timezone, quietHours.start, quietHours.end);

    const todayParts = getCivilDateParts(now, timezone);
    const todayStr = `${todayParts.year}-${String(todayParts.month).padStart(2, '0')}-${String(todayParts.day).padStart(2, '0')}`;

    const [dueRevisions, missedBlocks, exams, contests] = await Promise.all([
      RevisionSchedule.find({
        userId,
        status: { $in: ['PENDING', 'OVERDUE'] },
        scheduledDate: { $lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
      }).populate('topicId', 'name'),
      ScheduledStudyBlock.find({
        userId,
        date: { $lt: todayStr },
        status: 'SCHEDULED',
      }),
      Exam.find({ userId, status: { $ne: 'COMPLETED' } }),
      Contest.find({ userId, 'upsolveProblems.status': 'PENDING' }),
    ]);

    const notifications: IInAppNotification[] = [];

    // 1. Aggregated Revision Digest if > 3 due (Master Spec Section 20 Anti-Spam)
    if (dueRevisions.length > 3) {
      notifications.push({
        id: `rev_digest_${todayStr}`,
        type: 'REVISION_DUE',
        severity: 'WARNING',
        title: `Daily Revision Briefing (${dueRevisions.length} Topics Due)`,
        message: `${dueRevisions.length} spaced recall sessions are queued today to prevent memory decay.`,
        actionPath: '/revisions',
        createdAt: now.toISOString(),
      });
    } else {
      for (const rev of dueRevisions) {
        const topicName = (rev.topicId as any)?.name || 'Scheduled Topic';
        notifications.push({
          id: `rev_${rev._id.toString()}`,
          type: 'REVISION_DUE',
          severity: rev.status === 'OVERDUE' ? 'CRITICAL' : 'INFO',
          title: `Revision Due: ${topicName}`,
          message: `Interval ${rev.targetIntervalIndex} active recall diagnostic ready.`,
          actionPath: '/revisions',
          createdAt: now.toISOString(),
        });
      }
    }

    // 2. Missed Blocks Alert
    if (missedBlocks.length > 0) {
      notifications.push({
        id: `missed_${todayStr}`,
        type: 'SESSION_MISSED',
        severity: 'WARNING',
        title: `${missedBlocks.length} Unfulfilled Study Block${missedBlocks.length > 1 ? 's' : ''}`,
        message: `"${missedBlocks[0].name}" awaits rescheduling or drop decision.`,
        actionPath: '/timetable',
        createdAt: now.toISOString(),
      });
    }

    // 3. Exam Feasibility / Imminent Pace Alert
    for (const exam of exams) {
      const plan = computeExamPlan(
        new Date(exam.examDate),
        exam.dailyAvailableMinutes,
        exam.syllabus.map((s) => ({
          itemId: s.itemId,
          title: s.title,
          topicId: s.topicId?.toString() || null,
          weightage: s.weightage,
          baseHours: s.baseHours,
          completedHours: s.completedHours,
        })),
        {},
        timezone,
        now
      );
      if (!plan.isFeasible || plan.daysRemaining <= 14) {
        notifications.push({
          id: `exam_${exam._id.toString()}`,
          type: 'EXAM_PACE_ALERT',
          severity: !plan.isFeasible ? 'CRITICAL' : 'INFO',
          title: `${exam.title}: ${plan.daysRemaining}d remaining (Φ = ${plan.feasibilityIndex})`,
          message: plan.alertMessage || `Currently in Phase ${plan.currentPhase.phaseNumber}: ${plan.currentPhase.name}.`,
          actionPath: '/exams',
          createdAt: now.toISOString(),
        });
      }
    }

    // 4. Contest Upsolve Backlog Alert
    const pendingUpsolveCount = contests.reduce(
      (sum, c) => sum + c.upsolveProblems.filter((p) => p.status === 'PENDING').length,
      0
    );
    if (pendingUpsolveCount > 0) {
      notifications.push({
        id: `upsolve_${todayStr}`,
        type: 'CONTEST_UPSOLVE',
        severity: 'INFO',
        title: `${pendingUpsolveCount} Contest Problem${pendingUpsolveCount > 1 ? 's' : ''} Pending Upsolve`,
        message: 'Complete unsolved contest problems and link root causes to Mistake Vault.',
        actionPath: '/contests',
        createdAt: now.toISOString(),
      });
    }

    res.json({
      success: true,
      data: {
        notifications,
        count: notifications.length,
        inQuietHours,
        quietHours,
      },
    });
  } catch (err) {
    next(err);
  }
});

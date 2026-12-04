import { Router, Request, Response, NextFunction } from 'express';
import { TimetableRoutine } from '../models/TimetableRoutine.js';
import { ScheduledStudyBlock } from '../models/ScheduledStudyBlock.js';
import { Topic } from '../models/Topic.js';
import { Subject } from '../models/Subject.js';
import { RevisionSchedule } from '../models/RevisionSchedule.js';
import { User } from '../models/User.js';
import { authMiddleware } from '../middlewares/auth.js';
import { getCivilDateParts } from '../services/revisionEngine.js';

export const timetableRouter = Router();

timetableRouter.use(authMiddleware);

export function mapRoutineBlockTypeToScheduled(
  blockType: string
): 'LEARNING' | 'REVISION' | 'EXAM_PREP' | 'PROJECT' {
  switch (blockType) {
    case 'REVISION':
      return 'REVISION';
    case 'PROJECT':
      return 'PROJECT';
    case 'CONTEST':
    case 'EXAM_PREP':
      return 'EXAM_PREP';
    case 'STUDY':
    case 'LEARNING':
    default:
      return 'LEARNING';
  }
}

async function ensureDefaultRoutines(userId: string) {
  let routines = await TimetableRoutine.find({ userId }).sort({ dayOfWeek: 1 });
  if (routines.length > 0) return routines;

  const defaultWeek = [
    {
      dayOfWeek: 1,
      blocks: [
        { blockId: 'b_m1', name: 'Morning DSA & Algorithmic Practice', startTime: '07:00', endTime: '09:30', blockType: 'STUDY' },
        { blockId: 'b_m2', name: 'Evening Systems & Development', startTime: '18:00', endTime: '20:30', blockType: 'PROJECT' },
      ],
    },
    {
      dayOfWeek: 2,
      blocks: [
        { blockId: 'b_t1', name: 'Morning DSA & Spaced Recall', startTime: '07:00', endTime: '09:30', blockType: 'REVISION' },
        { blockId: 'b_t2', name: 'Evening Systems & Development', startTime: '18:00', endTime: '20:30', blockType: 'PROJECT' },
      ],
    },
    {
      dayOfWeek: 3,
      blocks: [
        { blockId: 'b_w1', name: 'Morning DSA & Concept Deep Dive', startTime: '07:00', endTime: '09:30', blockType: 'STUDY' },
        { blockId: 'b_w2', name: 'Evening Systems & Development', startTime: '18:00', endTime: '20:30', blockType: 'PROJECT' },
      ],
    },
    {
      dayOfWeek: 4,
      blocks: [
        { blockId: 'b_th1', name: 'Morning DSA & Spaced Recall', startTime: '07:00', endTime: '09:30', blockType: 'REVISION' },
        { blockId: 'b_th2', name: 'Evening Systems & Development', startTime: '18:00', endTime: '20:30', blockType: 'PROJECT' },
      ],
    },
    {
      dayOfWeek: 5,
      blocks: [
        { blockId: 'b_f1', name: 'Morning DSA Problem Solving', startTime: '07:00', endTime: '09:30', blockType: 'STUDY' },
        { blockId: 'b_f2', name: 'Evening Systems & Development', startTime: '18:00', endTime: '20:30', blockType: 'PROJECT' },
      ],
    },
    {
      dayOfWeek: 6,
      blocks: [
        { blockId: 'b_sa1', name: 'Core Project Development Sprint', startTime: '10:00', endTime: '15:00', blockType: 'PROJECT' },
      ],
    },
    {
      dayOfWeek: 0,
      blocks: [
        { blockId: 'b_su1', name: 'Weekly Contest & Upsolving Hub', startTime: '10:00', endTime: '13:00', blockType: 'CONTEST' },
        { blockId: 'b_su2', name: 'Mistake Bank Clearance & Review', startTime: '17:00', endTime: '19:00', blockType: 'REVISION' },
      ],
    },
  ];

  await TimetableRoutine.insertMany(defaultWeek.map((d) => ({ ...d, userId })));
  routines = await TimetableRoutine.find({ userId }).sort({ dayOfWeek: 1 });
  return routines;
}

// Get Weekly Routine Templates
timetableRouter.get('/routines', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const routines = await ensureDefaultRoutines(userId);
    res.json({ success: true, data: { routines } });
  } catch (err) {
    next(err);
  }
});

// Update Weekly Routine Block for a Day
timetableRouter.put('/routines/:dayOfWeek', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const dayOfWeek = Number(req.params.dayOfWeek);
    const { blocks } = req.body;

    // Verify all referenced targetSubjectIds belong to authenticated user
    if (Array.isArray(blocks)) {
      const subjectIds = blocks.map((b: any) => b.targetSubjectId).filter(Boolean);
      if (subjectIds.length > 0) {
        const uniqueSubjectIds = [...new Set(subjectIds)];
        const ownedCount = await Subject.countDocuments({ _id: { $in: uniqueSubjectIds }, userId });
        if (ownedCount !== uniqueSubjectIds.length) {
          return res.status(404).json({
            success: false,
            error: {
              code: 'SUBJECT_NOT_FOUND',
              message: 'One or more referenced subjects do not exist.',
            },
          });
        }
      }
    }

    const routine = await TimetableRoutine.findOneAndUpdate(
      { userId, dayOfWeek },
      { $set: { blocks } },
      { new: true, upsert: true }
    );

    res.json({ success: true, data: { routine } });
  } catch (err) {
    next(err);
  }
});

// Get Dynamic Daily Plan ("What should I study today?")
timetableRouter.get('/daily', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const now = new Date();
    const userDoc = await User.findById(userId).select('timezone preferences');
    const userTimezone = userDoc?.timezone || req.user?.timezone || 'Asia/Kolkata';

    let todayStr = req.query.date as string | undefined;
    if (!todayStr) {
      const p = getCivilDateParts(now, userTimezone);
      todayStr = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
    }

    const [y, m, d] = todayStr.split('-').map(Number);
    const todayNoon = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
    const dayOfWeek = todayNoon.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;

    // 1. Fetch any already scheduled blocks for today
    let dailyBlocks = await ScheduledStudyBlock.find({ userId, date: todayStr })
      .populate('allocatedTopicId', 'name slug lifecycleStatus masteryScore')
      .populate('allocatedSubjectId', 'name color icon');

    // 2. If no blocks are generated yet for today, dynamically compile from routine & priority backlog
    if (dailyBlocks.length === 0) {
      await ensureDefaultRoutines(userId);
      const routine = await TimetableRoutine.findOne({ userId, dayOfWeek });
      const routineBlocks = routine?.blocks || [];

      // Fetch pending revisions & high-priority topics
      const pendingRevisions = await RevisionSchedule.find({
        userId,
        status: { $in: ['PENDING', 'OVERDUE'] },
      }).populate('topicId');

      const learningTopics = await Topic.find({
        userId,
        lifecycleStatus: { $in: ['LEARNING', 'NOT_STARTED'] },
      }).sort({ lifecycleStatus: 1, updatedAt: -1 });

      const newBlocks: any[] = [];
      let revIndex = 0;
      let topicIndex = 0;

      for (const rb of routineBlocks) {
        let allocatedTopicId: any = null;
        const blockType = mapRoutineBlockTypeToScheduled(rb.blockType);

        if (rb.blockType === 'REVISION' && pendingRevisions[revIndex]) {
          allocatedTopicId = pendingRevisions[revIndex].topicId?._id;
          revIndex++;
        } else if (rb.blockType === 'STUDY' && learningTopics[topicIndex]) {
          allocatedTopicId = learningTopics[topicIndex]._id;
          topicIndex++;
        }

        const [startH, startM] = rb.startTime.split(':').map(Number);
        const [endH, endM] = rb.endTime.split(':').map(Number);
        const plannedMinutes = (endH * 60 + endM) - (startH * 60 + startM);

        newBlocks.push({
          userId,
          date: todayStr,
          routineBlockId: rb.blockId,
          name: rb.name,
          startTime: rb.startTime,
          endTime: rb.endTime,
          allocatedTopicId,
          allocatedSubjectId: rb.targetSubjectId || null,
          type: blockType,
          plannedMinutes: Math.max(30, plannedMinutes),
          status: 'SCHEDULED',
        });
      }

      if (newBlocks.length > 0) {
        await ScheduledStudyBlock.insertMany(newBlocks);
        dailyBlocks = await ScheduledStudyBlock.find({ userId, date: todayStr })
          .populate('allocatedTopicId', 'name slug lifecycleStatus masteryScore')
          .populate('allocatedSubjectId', 'name color icon');
      }
    }

    // 3. Check for missed blocks from previous days & apply user's missedBlockStrategy
    let missedBlocks = await ScheduledStudyBlock.find({
      userId,
      date: { $lt: todayStr },
      status: 'SCHEDULED',
    }).populate('allocatedTopicId', 'name slug');

    if (missedBlocks.length > 0 && userDoc?.preferences?.missedBlockStrategy === 'AUTO_PUSH') {
      const carriedBlocks = missedBlocks.map((mb) => ({
        userId,
        date: todayStr,
        name: `[Carried Over] ${mb.name}`,
        startTime: mb.startTime,
        endTime: mb.endTime,
        allocatedTopicId: mb.allocatedTopicId?._id || null,
        allocatedSubjectId: mb.allocatedSubjectId || null,
        type: mb.type,
        plannedMinutes: mb.plannedMinutes,
        status: 'SCHEDULED',
      }));
      await ScheduledStudyBlock.insertMany(carriedBlocks);
      await ScheduledStudyBlock.updateMany(
        { _id: { $in: missedBlocks.map((m) => m._id) }, userId },
        { $set: { status: 'RESCHEDULED', rescheduledToDate: todayStr } }
      );
      dailyBlocks = await ScheduledStudyBlock.find({ userId, date: todayStr })
        .populate('allocatedTopicId', 'name slug lifecycleStatus masteryScore')
        .populate('allocatedSubjectId', 'name color icon');
      missedBlocks = [];
    }

    // 4. Compute Plan vs Reality for today
    const totalPlannedMinutes = dailyBlocks.reduce((acc, b) => acc + b.plannedMinutes, 0);
    const totalActualMinutes = dailyBlocks.reduce((acc, b) => acc + b.activeFocusMinutes, 0);

    // 5. Schedule Burnout Alert (Master Spec Section 14: Execution Ratio < 0.70 across 3 recent days)
    const priorBlocks = await ScheduledStudyBlock.find({
      userId,
      date: { $lt: todayStr },
    })
      .sort({ date: -1 })
      .limit(40);

    const byDate = new Map<string, { planned: number; actual: number }>();
    for (const blk of priorBlocks) {
      const entry = byDate.get(blk.date) || { planned: 0, actual: 0 };
      entry.planned += blk.plannedMinutes || 0;
      entry.actual += blk.activeFocusMinutes || 0;
      byDate.set(blk.date, entry);
    }

    const recentDays = Array.from(byDate.entries()).slice(0, 3);
    const lowAdherenceStreak =
      recentDays.length === 3 &&
      recentDays.every(([, stats]) => stats.planned > 0 && stats.actual / stats.planned < 0.7);

    const burnoutAlert = lowAdherenceStreak
      ? {
          triggered: true,
          message:
            'Schedule Burnout Alert: Execution Ratio has been below 70% for 3 consecutive scheduled days. Consider trimming daily routine quotas by 20% in your Weekly Routine Editor.',
        }
      : null;

    res.json({
      success: true,
      data: {
        date: todayStr,
        dayOfWeek,
        blocks: dailyBlocks,
        missedBlocks,
        burnoutAlert,
        planVsReality: {
          plannedMinutes: totalPlannedMinutes,
          actualMinutes: totalActualMinutes,
          adherenceRatio: totalPlannedMinutes > 0 ? Math.round((totalActualMinutes / totalPlannedMinutes) * 100) : 0,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// Update/Reschedule a block
timetableRouter.patch('/blocks/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const blockId = req.params.id;
    const { status, rescheduledToDate } = req.body;

    let targetDate = rescheduledToDate;
    if (status === 'RESCHEDULED' && !targetDate) {
      const userDoc = await User.findById(userId).select('timezone');
      const tz = userDoc?.timezone || req.user?.timezone || 'Asia/Kolkata';
      const p = getCivilDateParts(new Date(), tz);
      targetDate = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
    }

    // Client is strictly forbidden from manually manipulating study durations
    const block = await ScheduledStudyBlock.findOneAndUpdate(
      { _id: blockId, userId },
      {
        $set: {
          ...(status && { status }),
          ...(targetDate && { rescheduledToDate: targetDate }),
        },
      },
      { new: true }
    );

    if (!block) {
      return res.status(404).json({
        success: false,
        error: { code: 'STUDY_BLOCK_NOT_FOUND', message: 'Scheduled study block not found.' },
      });
    }

    let carriedBlock = null;
    if (status === 'RESCHEDULED' && targetDate) {
      carriedBlock = await ScheduledStudyBlock.create({
        userId,
        date: targetDate,
        name: `[Rescheduled] ${block.name}`,
        startTime: block.startTime,
        endTime: block.endTime,
        allocatedTopicId: block.allocatedTopicId || null,
        allocatedSubjectId: block.allocatedSubjectId || null,
        type: block.type,
        plannedMinutes: block.plannedMinutes,
        status: 'SCHEDULED',
      });
    }

    res.json({ success: true, data: { block, carriedBlock } });
  } catch (err) {
    next(err);
  }
});

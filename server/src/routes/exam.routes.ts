import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { Exam } from '../models/Exam.js';
import { Topic } from '../models/Topic.js';
import { User } from '../models/User.js';
import { authMiddleware } from '../middlewares/auth.js';
import { computeExamPlan } from '../services/examPlannerService.js';

export const examRouter = Router();

examRouter.use(authMiddleware);

async function validateOwnedTopicIds(userId: string, topicIds: Array<string | null | undefined>): Promise<boolean> {
  const validIds = [...new Set(topicIds.filter((id): id is string => Boolean(id && String(id).trim())))];
  if (validIds.length === 0) return true;
  const count = await Topic.countDocuments({ _id: { $in: validIds }, userId });
  return count === validIds.length;
}

async function hydrateExamWithPlan(exam: any, userId: string, timezone: string) {
  const topicIds = (exam.syllabus || [])
    .map((s: any) => s.topicId?.toString())
    .filter(Boolean);

  const topics = topicIds.length > 0
    ? await Topic.find({ _id: { $in: topicIds }, userId }).select('_id masteryScore name lifecycleStatus')
    : [];

  const masteryMap: Record<string, number> = {};
  for (const t of topics) {
    masteryMap[t._id.toString()] = t.masteryScore;
  }

  const plan = computeExamPlan(
    new Date(exam.examDate),
    exam.dailyAvailableMinutes,
    (exam.syllabus || []).map((s: any) => ({
      itemId: s.itemId,
      title: s.title,
      topicId: s.topicId ? s.topicId.toString() : null,
      weightage: s.weightage,
      baseHours: s.baseHours,
      completedHours: s.completedHours,
    })),
    masteryMap,
    timezone
  );

  return {
    ...exam.toObject(),
    plan,
  };
}

// 1. List all exams with computed Backward Induction Plans
examRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const user = await User.findById(userId).select('timezone');
    const timezone = user?.timezone || req.user?.timezone || 'Asia/Kolkata';

    const exams = await Exam.find({ userId }).sort({ examDate: 1 });
    const enriched = await Promise.all(exams.map((exam) => hydrateExamWithPlan(exam, userId, timezone)));

    res.json({ success: true, data: { exams: enriched } });
  } catch (err) {
    next(err);
  }
});

// 2. Create Exam with Syllabus Breakdown
examRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { title, description, examDate, dailyAvailableMinutes, targetScore, syllabus } = req.body;

    if (!title || !examDate) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Exam title and examDate are required.' },
      });
    }

    const parsedDate = new Date(examDate);
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid examDate format.' },
      });
    }

    const rawSyllabus = Array.isArray(syllabus) ? syllabus : [];
    const topicIds = rawSyllabus.map((item: any) => item?.topicId);
    const owned = await validateOwnedTopicIds(userId, topicIds);
    if (!owned) {
      return res.status(404).json({
        success: false,
        error: { code: 'TOPIC_NOT_FOUND', message: 'One or more referenced syllabus topics do not exist.' },
      });
    }

    const normalizedSyllabus = rawSyllabus.map((item: any) => ({
      itemId: item.itemId || `syl_${crypto.randomUUID().slice(0, 8)}`,
      title: String(item.title || 'Untitled Syllabus Topic').trim(),
      topicId: item.topicId || null,
      weightage: Math.min(5, Math.max(1, Number(item.weightage) || 3)),
      baseHours: Math.max(0.5, Number(item.baseHours) || 4),
      completedHours: Math.max(0, Number(item.completedHours) || 0),
    }));

    const exam = await Exam.create({
      userId,
      title: String(title).trim(),
      description: description || '',
      examDate: parsedDate,
      dailyAvailableMinutes: Math.min(720, Math.max(15, Number(dailyAvailableMinutes) || 120)),
      targetScore: Math.min(100, Math.max(1, Number(targetScore) || 85)),
      syllabus: normalizedSyllabus,
    });

    const user = await User.findById(userId).select('timezone');
    const enriched = await hydrateExamWithPlan(exam, userId, user?.timezone || req.user?.timezone || 'Asia/Kolkata');

    res.status(201).json({ success: true, data: { exam: enriched } });
  } catch (err) {
    next(err);
  }
});

// 3. Update Exam or Syllabus Progress
examRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { title, description, examDate, dailyAvailableMinutes, targetScore, status, syllabus } = req.body;

    const exam = await Exam.findOne({ _id: req.params.id, userId });
    if (!exam) {
      return res.status(404).json({
        success: false,
        error: { code: 'EXAM_NOT_FOUND', message: 'Exam not found.' },
      });
    }

    if (Array.isArray(syllabus)) {
      const owned = await validateOwnedTopicIds(userId, syllabus.map((s: any) => s?.topicId));
      if (!owned) {
        return res.status(404).json({
          success: false,
          error: { code: 'TOPIC_NOT_FOUND', message: 'Referenced topic not found.' },
        });
      }
      exam.syllabus = syllabus.map((item: any) => ({
        itemId: item.itemId || `syl_${crypto.randomUUID().slice(0, 8)}`,
        title: String(item.title || 'Untitled').trim(),
        topicId: item.topicId || null,
        weightage: Math.min(5, Math.max(1, Number(item.weightage) || 3)),
        baseHours: Math.max(0.5, Number(item.baseHours) || 4),
        completedHours: Math.max(0, Number(item.completedHours) || 0),
      }));
    }

    if (title !== undefined) exam.title = String(title).trim();
    if (description !== undefined) exam.description = String(description);
    if (examDate !== undefined) {
      const parsed = new Date(examDate);
      if (isNaN(parsed.getTime())) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid examDate.' },
        });
      }
      exam.examDate = parsed;
    }
    if (dailyAvailableMinutes !== undefined) {
      exam.dailyAvailableMinutes = Math.min(720, Math.max(15, Number(dailyAvailableMinutes) || 120));
    }
    if (targetScore !== undefined) {
      exam.targetScore = Math.min(100, Math.max(1, Number(targetScore) || 85));
    }
    if (status && ['PLANNING', 'ACTIVE', 'COMPLETED'].includes(status)) {
      exam.status = status;
    }

    await exam.save();

    const user = await User.findById(userId).select('timezone');
    const enriched = await hydrateExamWithPlan(exam, userId, user?.timezone || req.user?.timezone || 'Asia/Kolkata');

    res.json({ success: true, data: { exam: enriched } });
  } catch (err) {
    next(err);
  }
});

// 4. Log Mock Exam Result
examRouter.post('/:id/mocks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { title, scorePercentage, notes, date } = req.body;

    if (!title || scorePercentage === undefined || isNaN(Number(scorePercentage))) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Mock exam title and numeric scorePercentage are required.' },
      });
    }

    const exam = await Exam.findOne({ _id: req.params.id, userId });
    if (!exam) {
      return res.status(404).json({
        success: false,
        error: { code: 'EXAM_NOT_FOUND', message: 'Exam not found.' },
      });
    }

    exam.mockLogs.push({
      logId: `mock_${crypto.randomUUID().slice(0, 8)}`,
      title: String(title).trim(),
      date: date ? new Date(date) : new Date(),
      scorePercentage: Math.min(100, Math.max(0, Number(scorePercentage))),
      notes: notes ? String(notes) : '',
    });

    await exam.save();

    const user = await User.findById(userId).select('timezone');
    const enriched = await hydrateExamWithPlan(exam, userId, user?.timezone || req.user?.timezone || 'Asia/Kolkata');

    res.status(201).json({ success: true, data: { exam: enriched } });
  } catch (err) {
    next(err);
  }
});

// 5. Delete Exam
examRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await Exam.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: { code: 'EXAM_NOT_FOUND', message: 'Exam not found.' },
      });
    }
    res.json({ success: true, data: { deletedId: deleted._id } });
  } catch (err) {
    next(err);
  }
});

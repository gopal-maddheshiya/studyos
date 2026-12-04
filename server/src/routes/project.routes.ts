import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { Project } from '../models/Project.js';
import { Topic } from '../models/Topic.js';
import { Mistake } from '../models/Mistake.js';
import { authMiddleware } from '../middlewares/auth.js';
import { calculateTopicMastery } from '../services/evidenceScoring.js';

export const projectRouter = Router();

projectRouter.use(authMiddleware);

// Helper to credit topic application evidence when a linked milestone reaches DONE
async function creditMilestoneEvidence(userId: string, topicId: string) {
  const topic = await Topic.findOne({ _id: topicId, userId });
  if (!topic) return null;

  topic.applicationScore = Math.min(100, topic.applicationScore + 15);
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
  return topic;
}

// 1. Get all projects
projectRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const projects = await Project.find({ userId })
      .populate('milestones.linkedTopicId', 'name slug lifecycleStatus masteryScore')
      .sort({ updatedAt: -1 });

    res.json({ success: true, data: { projects } });
  } catch (err) {
    next(err);
  }
});

// 2. Create project with milestones & tasks
projectRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { title, description, repoUrl, status, milestones } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Project title is required.' },
      });
    }

    const rawMilestones = Array.isArray(milestones) ? milestones : [];
    const topicIds = [...new Set(rawMilestones.map((m: any) => m?.linkedTopicId).filter(Boolean))];
    if (topicIds.length > 0) {
      const ownedCount = await Topic.countDocuments({ _id: { $in: topicIds }, userId });
      if (ownedCount !== topicIds.length) {
        return res.status(404).json({
          success: false,
          error: { code: 'TOPIC_NOT_FOUND', message: 'One or more referenced linked topics do not exist.' },
        });
      }
    }

    const normalizedMilestones = rawMilestones.map((m: any) => ({
      milestoneId: m.milestoneId || `ms_${crypto.randomUUID().slice(0, 8)}`,
      title: String(m.title || 'Untitled Milestone').trim(),
      dueDate: m.dueDate ? new Date(m.dueDate) : null,
      linkedTopicId: m.linkedTopicId || null,
      prUrl: m.prUrl ? String(m.prUrl).trim() : '',
      status: ['TODO', 'IN_PROGRESS', 'DONE'].includes(m.status) ? m.status : 'TODO',
      evidenceCredited: false,
      tasks: Array.isArray(m.tasks)
        ? m.tasks.map((t: any) => ({
            taskId: t.taskId || `tsk_${crypto.randomUUID().slice(0, 8)}`,
            title: String(t.title || 'Task').trim(),
            completed: Boolean(t.completed),
            loggedMinutes: Math.max(0, Number(t.loggedMinutes) || 0),
          }))
        : [],
    }));

    const project = await Project.create({
      userId,
      title: String(title).trim(),
      description: description ? String(description) : '',
      repoUrl: repoUrl ? String(repoUrl).trim() : '',
      status: ['PLANNING', 'IN_PROGRESS', 'COMPLETED'].includes(status) ? status : 'IN_PROGRESS',
      milestones: normalizedMilestones,
    });

    await project.populate('milestones.linkedTopicId', 'name slug lifecycleStatus masteryScore');

    res.status(201).json({ success: true, data: { project } });
  } catch (err) {
    next(err);
  }
});

// 3. Update project / toggle milestone or task (triggers Topic evidence cross-pollination)
projectRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { title, description, repoUrl, status, milestones } = req.body;

    const project = await Project.findOne({ _id: req.params.id, userId });
    if (!project) {
      return res.status(404).json({
        success: false,
        error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found.' },
      });
    }

    const creditedTopics: any[] = [];

    if (Array.isArray(milestones)) {
      const topicIds = [...new Set(milestones.map((m: any) => m?.linkedTopicId).filter(Boolean))];
      if (topicIds.length > 0) {
        const ownedCount = await Topic.countDocuments({ _id: { $in: topicIds }, userId });
        if (ownedCount !== topicIds.length) {
          return res.status(404).json({
            success: false,
            error: { code: 'TOPIC_NOT_FOUND', message: 'Referenced linked topic not found.' },
          });
        }
      }

      const existingMap = new Map(project.milestones.map((m) => [m.milestoneId, m]));

      const updatedMilestones = [];
      for (const m of milestones) {
        const msId = m.milestoneId || `ms_${crypto.randomUUID().slice(0, 8)}`;
        const prev = existingMap.get(msId);
        const alreadyCredited = Boolean(prev?.evidenceCredited);
        const tasks = Array.isArray(m.tasks)
          ? m.tasks.map((t: any) => ({
              taskId: t.taskId || `tsk_${crypto.randomUUID().slice(0, 8)}`,
              title: String(t.title || 'Task').trim(),
              completed: Boolean(t.completed),
              loggedMinutes: Math.max(0, Number(t.loggedMinutes) || 0),
            }))
          : [];

        const nextStatus = ['TODO', 'IN_PROGRESS', 'DONE'].includes(m.status) ? m.status : 'TODO';
        const linkedTopicId = m.linkedTopicId || null;

        let nowCredited = alreadyCredited;
        if (nextStatus === 'DONE' && linkedTopicId && !alreadyCredited) {
          const updatedTopic = await creditMilestoneEvidence(userId, String(linkedTopicId));
          if (updatedTopic) {
            creditedTopics.push(updatedTopic);
            nowCredited = true;
          }
        }

        updatedMilestones.push({
          milestoneId: msId,
          title: String(m.title || 'Untitled Milestone').trim(),
          dueDate: m.dueDate ? new Date(m.dueDate) : null,
          linkedTopicId,
          prUrl: m.prUrl ? String(m.prUrl).trim() : '',
          status: nextStatus,
          evidenceCredited: nowCredited,
          tasks,
        });
      }
      project.milestones = updatedMilestones as any;
    }

    if (title !== undefined) project.title = String(title).trim();
    if (description !== undefined) project.description = String(description);
    if (repoUrl !== undefined) project.repoUrl = String(repoUrl).trim();
    if (status && ['PLANNING', 'IN_PROGRESS', 'COMPLETED'].includes(status)) {
      project.status = status;
    }

    await project.save();
    await project.populate('milestones.linkedTopicId', 'name slug lifecycleStatus masteryScore');

    res.json({ success: true, data: { project, creditedTopics } });
  } catch (err) {
    next(err);
  }
});

// 4. Delete project
projectRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await Project.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found.' },
      });
    }
    res.json({ success: true, data: { deletedId: deleted._id } });
  } catch (err) {
    next(err);
  }
});

import assert from 'node:assert';
import mongoose from 'mongoose';
import {
  Rule247RevisionEngine,
  SM2RevisionEngine,
  FSRSRevisionEngine,
  getRevisionEngine,
  getCivilDateParts,
} from '../services/revisionEngine.js';
import { computeExamPlan } from '../services/examPlannerService.js';
import { calculateTopicMastery } from '../services/evidenceScoring.js';
import { Exam } from '../models/Exam.js';
import { Contest } from '../models/Contest.js';
import { Project } from '../models/Project.js';
import { ScheduledStudyBlock } from '../models/ScheduledStudyBlock.js';
import { mapRoutineBlockTypeToScheduled } from '../routes/timetable.routes.js';

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(err);
    failed++;
  }
}

async function main() {
  console.log('\n====================================================');
  console.log(' RUNNING STUDYOS PHASE 2 & COMPLETENESS TEST SUITE');
  console.log('====================================================\n');

  console.log('--- 1. PLUGGABLE REVISION ENGINES (2-4-7, SM-2, FSRS) ---');

  await runTest('Factory getRevisionEngine resolves all 3 algorithms cleanly', () => {
    assert.ok(getRevisionEngine('RULE_2_4_7') instanceof Rule247RevisionEngine);
    assert.ok(getRevisionEngine('SM_2') instanceof SM2RevisionEngine);
    assert.ok(getRevisionEngine('FSRS') instanceof FSRSRevisionEngine);
    assert.ok(getRevisionEngine(undefined) instanceof Rule247RevisionEngine);
  });

  await runTest('SM-2 scales intervals across cycles and aligns to local civil midnight', () => {
    const engine = new SM2RevisionEngine();
    const r0 = engine.calculateNextSchedule(0, 0, 2.0, true, 4, 'Asia/Kolkata');
    assert.strictEqual(r0.nextIntervalDays, 1);
    assert.strictEqual(r0.isPromoted, true);

    const r1 = engine.calculateNextSchedule(1, 0, r0.newStabilityDays, true, 5, 'Asia/Kolkata');
    assert.strictEqual(r1.nextIntervalDays, 6);

    const r2 = engine.calculateNextSchedule(2, 0, r1.newStabilityDays, true, 5, 'America/New_York');
    assert.ok(r2.nextIntervalDays >= 6 && r2.nextIntervalDays <= 60);

    const nyParts = getCivilDateParts(r2.nextScheduledDate, 'America/New_York');
    assert.strictEqual(nyParts.hour, 0);
    assert.strictEqual(nyParts.minute, 0);
    assert.strictEqual(nyParts.second, 0);
  });

  await runTest('SM-2 strictly enforces Day-1 contraction and zero interval advance on failure', () => {
    const engine = new SM2RevisionEngine();
    const res = engine.calculateNextSchedule(2, 1, 10.0, false, 1, 'Asia/Kolkata');
    assert.strictEqual(res.isPromoted, false);
    assert.strictEqual(res.nextIntervalDays, 1);
    assert.strictEqual(res.nextIntervalIndex, 2);
    assert.strictEqual(res.cycleCountIncrement, 0);
    assert.strictEqual(res.newStabilityDays, 5.0);
  });

  await runTest('FSRS grows stability faster on higher recall confidence and respects failure bounds', () => {
    const engine = new FSRSRevisionEngine();
    const easy = engine.calculateNextSchedule(1, 1, 6.0, true, 5, 'UTC');
    const hard = engine.calculateNextSchedule(1, 1, 6.0, true, 2, 'UTC');
    assert.ok(easy.newStabilityDays > hard.newStabilityDays, 'FSRS easy recall must yield higher stability');
    assert.ok(easy.nextIntervalDays >= hard.nextIntervalDays);

    const fail = engine.calculateNextSchedule(2, 1, 2.0, false, 1, 'UTC');
    assert.strictEqual(fail.isPromoted, false);
    assert.strictEqual(fail.nextIntervalDays, 1);
    assert.strictEqual(fail.nextIntervalIndex, 2);
    assert.ok(fail.newStabilityDays >= 1.0);
  });

  console.log('\n--- 2. BACKWARD INDUCTION EXAM PLANNER ---');

  await runTest('Feasible syllabus calculates Phi >= 1.0 and Phase 1 (>21d)', () => {
    const now = new Date('2026-12-01T10:00:00Z');
    const examDate = new Date('2026-12-31T10:00:00Z'); // 30 days ahead
    const plan = computeExamPlan(
      examDate,
      120, // 2h/day => 60h total
      [
        { itemId: 's1', title: 'Graphs', topicId: 't1', weightage: 5, baseHours: 10, completedHours: 2 },
        { itemId: 's2', title: 'DP', topicId: null, weightage: 4, baseHours: 8, completedHours: 0 },
      ],
      { t1: 80 }, // High existing mastery discounts remaining work
      'UTC',
      now
    );

    assert.strictEqual(plan.daysRemaining, 30);
    assert.strictEqual(plan.totalAvailableHours, 60);
    assert.strictEqual(plan.isFeasible, true);
    assert.ok(plan.feasibilityIndex >= 1.0);
    assert.strictEqual(plan.alertMessage, null);
    assert.strictEqual(plan.currentPhase.phaseNumber, 1);
    assert.strictEqual(plan.currentPhase.name, 'Deep Ingestion');
  });

  await runTest('Overloaded exam schedule flags Phi < 1.0 deficit and Phase 3 (<=7d)', () => {
    const now = new Date('2026-12-01T10:00:00Z');
    const examDate = new Date('2026-12-06T10:00:00Z'); // 5 days ahead
    const plan = computeExamPlan(
      examDate,
      60, // 1h/day => 5h available
      [{ itemId: 's1', title: 'Entire Syllabus', topicId: null, weightage: 5, baseHours: 30, completedHours: 0 }],
      {},
      'UTC',
      now
    );

    assert.strictEqual(plan.daysRemaining, 5);
    assert.strictEqual(plan.isFeasible, false);
    assert.ok(plan.feasibilityIndex < 1.0);
    assert.ok(plan.deficitHours > 0);
    assert.ok(plan.recommendedExtraMinutesPerDay > 0);
    assert.ok(plan.alertMessage && plan.alertMessage.includes('Deficit'));
    assert.strictEqual(plan.currentPhase.phaseNumber, 3);
    assert.strictEqual(plan.currentPhase.name, 'High-Fidelity Simulation');
  });

  await runTest('Exam Phase 2 Consolidation (14d) & Phase 4 Taper (1d) + IANA civil date delta', () => {
    const now = new Date('2026-12-01T20:00:00Z'); // Dec 2 01:30 AM in Asia/Kolkata
    const exam14 = new Date('2026-12-16T04:00:00Z'); // Dec 16 09:30 AM in Asia/Kolkata => 14 days
    const p2 = computeExamPlan(exam14, 120, [], {}, 'Asia/Kolkata', now);
    assert.strictEqual(p2.daysRemaining, 14);
    assert.strictEqual(p2.currentPhase.phaseNumber, 2);
    assert.strictEqual(p2.currentPhase.name, 'Consolidation');

    const exam1 = new Date('2026-12-03T04:00:00Z'); // Dec 3 09:30 AM IST => 1 day from Dec 2 IST
    const p4 = computeExamPlan(exam1, 120, [], {}, 'Asia/Kolkata', now);
    assert.strictEqual(p4.daysRemaining, 1);
    assert.strictEqual(p4.currentPhase.phaseNumber, 4);
    assert.strictEqual(p4.currentPhase.name, 'Taper & Mental Priming');
  });

  console.log('\n--- 3. SCHEMA VALIDATION FOR EXAM, CONTEST & PROJECT ---');

  await runTest('Exam schema validates valid exam and rejects missing title', () => {
    const valid = new Exam({
      userId: new mongoose.Types.ObjectId(),
      title: 'GATE CS',
      examDate: new Date(),
      dailyAvailableMinutes: 180,
      syllabus: [{ itemId: 's1', title: 'OS', weightage: 4, baseHours: 10, completedHours: 2 }],
    });
    assert.strictEqual(valid.validateSync(), undefined);

    const invalid = new Exam({
      userId: new mongoose.Types.ObjectId(),
      examDate: new Date(),
    });
    const err = invalid.validateSync();
    assert.ok(err?.errors?.title);
  });

  await runTest('Contest schema validates platform enum and upsolve queue subdocuments', () => {
    const valid = new Contest({
      userId: new mongoose.Types.ObjectId(),
      platform: 'CODEFORCES',
      contestName: 'Round 990',
      contestDate: new Date(),
      ratingBefore: 1600,
      ratingAfter: 1645,
      problemsAttempted: 5,
      problemsSolved: 3,
      upsolveProblems: [{ problemId: 'p1', title: 'Tree DP', difficulty: 'HARD', status: 'PENDING' }],
    });
    assert.strictEqual(valid.validateSync(), undefined);

    const invalid = new Contest({
      userId: new mongoose.Types.ObjectId(),
      platform: 'INVALID_PLATFORM',
      contestName: 'Bad',
      contestDate: new Date(),
    });
    assert.ok(invalid.validateSync()?.errors?.platform);
  });

  await runTest('Project schema validates milestone & task subdocuments', () => {
    const valid = new Project({
      userId: new mongoose.Types.ObjectId(),
      title: 'Distributed KV Store',
      milestones: [
        {
          milestoneId: 'm1',
          title: 'Raft Consensus',
          status: 'TODO',
          tasks: [{ taskId: 't1', title: 'Implement Leader Election', completed: false, loggedMinutes: 0 }],
        },
      ],
    });
    assert.strictEqual(valid.validateSync(), undefined);
  });

  await runTest('Timetable routine blockType mapping satisfies ScheduledStudyBlock enum validation', () => {
    const cases: Array<[string, string]> = [
      ['STUDY', 'LEARNING'],
      ['CONTEST', 'EXAM_PREP'],
      ['REVISION', 'REVISION'],
      ['PROJECT', 'PROJECT'],
    ];
    for (const [routineType, expectedScheduledType] of cases) {
      const mapped = mapRoutineBlockTypeToScheduled(routineType);
      assert.strictEqual(mapped, expectedScheduledType);

      const block = new ScheduledStudyBlock({
        userId: new mongoose.Types.ObjectId(),
        date: '2026-12-04',
        name: `Block ${routineType}`,
        startTime: '07:00',
        endTime: '09:00',
        type: mapped,
        plannedMinutes: 120,
      });
      assert.strictEqual(block.validateSync(), undefined, `Mapped type ${mapped} must pass ScheduledStudyBlock schema`);
    }
  });

  console.log('\n--- 4. EVIDENCE CROSS-POLLINATION MATH ---');

  await runTest('Milestone / Upsolve applicationScore bump recalculates Mastery without bypassing Mistake lock', () => {
    const before = calculateTopicMastery('RETAINED', {
      comprehensionScore: 90,
      applicationScore: 70,
      retentionScore: 88,
      consistencyScore: 85,
      stabilityDays: 10,
      totalStudyMinutes: 180,
      revisionCycleCount: 3,
      unresolvedMistakeCount: 1,
    });
    // Blocked from MASTERED because unresolvedMistakeCount === 1 (Master Spec invariant)
    assert.strictEqual(before.newStatus, 'RETAINED');

    // Upsolved + resolved mistake => bumps applicationScore >= 75 and masteryScore >= 85 -> promotes to MASTERED
    const after = calculateTopicMastery('RETAINED', {
      comprehensionScore: 90,
      applicationScore: 85,
      retentionScore: 88,
      consistencyScore: 85,
      stabilityDays: 10,
      totalStudyMinutes: 180,
      revisionCycleCount: 3,
      unresolvedMistakeCount: 0,
    });
    assert.ok(after.masteryScore > before.masteryScore);
    assert.ok(after.masteryScore >= 85);
    assert.strictEqual(after.newStatus, 'MASTERED');
  });

  console.log('\n====================================================');
  console.log(` PHASE 2 TEST SUMMARY: ${passed}/${passed + failed} PASSED (${failed} FAILED)`);
  console.log('====================================================\n');

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Fatal test failure:', err);
  process.exit(1);
});

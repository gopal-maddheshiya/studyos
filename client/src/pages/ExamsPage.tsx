import React, { useState, useEffect } from 'react';
import { GraduationCap, Plus, AlertTriangle, CheckCircle2, Trash2, Clock, Target, X } from 'lucide-react';
import { api } from '../api/client.js';
import type { IExam, ITopic } from '../api/types.js';

export const ExamsPage: React.FC = () => {
  const [exams, setExams] = useState<IExam[]>([]);
  const [topics, setTopics] = useState<ITopic[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [examDate, setExamDate] = useState(() => {
    const d = new Date(Date.now() + 28 * 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
  });
  const [dailyMinutes, setDailyMinutes] = useState(120);
  const [targetScore, setTargetScore] = useState(85);
  const [draftSyllabus, setDraftSyllabus] = useState<
    Array<{ title: string; topicId: string; weightage: number; baseHours: number }>
  >([{ title: 'Graph Algorithms & Shortest Paths', topicId: '', weightage: 5, baseHours: 8 }]);

  // Mock log state
  const [mockTitle, setMockTitle] = useState('');
  const [mockScore, setMockScore] = useState(75);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      const [examRes, subRes] = await Promise.all([
        api.getExams(),
        api.getSubjects().catch(() => ({ subjects: [] })),
      ]);
      setExams(examRes.exams || []);
      const allTopics = (subRes.subjects || []).flatMap((s) => s.topics || []);
      setTopics(allTopics);
      if (examRes.exams?.length > 0) {
        setSelectedExamId((prev) =>
          prev && examRes.exams.some((e) => e._id === prev) ? prev : examRes.exams[0]._id
        );
      } else {
        setSelectedExamId(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.getExams(),
      api.getSubjects().catch(() => ({ subjects: [] })),
    ])
      .then(([examRes, subRes]) => {
        if (!mounted) return;
        const list = examRes.exams || [];
        setExams(list);
        setTopics((subRes.subjects || []).flatMap((s) => s.topics || []));
        if (list.length > 0) setSelectedExamId(list[0]._id);
      })
      .catch(console.error);
    return () => {
      mounted = false;
    };
  }, []);

  const selectedExam = exams.find((e) => e._id === selectedExamId) || exams[0] || null;

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await api.createExam({
        title: title.trim(),
        examDate,
        dailyAvailableMinutes: dailyMinutes,
        targetScore,
        syllabus: draftSyllabus
          .filter((s) => s.title.trim())
          .map((s) => ({
            title: s.title.trim(),
            topicId: s.topicId || null,
            weightage: s.weightage,
            baseHours: s.baseHours,
          })),
      });
      setShowCreateModal(false);
      setTitle('');
      await loadData();
      setSelectedExamId(res.exam._id);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSyllabusHours = async (exam: IExam, itemId: string, completedHours: number) => {
    const updatedSyllabus = exam.syllabus.map((item) =>
      item.itemId === itemId ? { ...item, completedHours } : item
    );
    try {
      await api.updateExam(exam._id, { syllabus: updatedSyllabus });
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogMock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !mockTitle.trim()) return;
    try {
      await api.logMockExam(selectedExam._id, { title: mockTitle.trim(), scorePercentage: mockScore });
      setMockTitle('');
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteExam = async (examId: string) => {
    try {
      await api.deleteExam(examId);
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div style={{ padding: '32px 40px', maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <GraduationCap size={22} color="var(--accent-terracotta)" />
            <h1 style={{ fontSize: '28px', fontWeight: 800 }}>Backward Induction Exam Planner</h1>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
            Works backward from your exam date using syllabus weightage, live Topic mastery, and daily focus inventory.
          </p>
        </div>

        <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
          <Plus size={16} />
          <span>New Exam Roadmap</span>
        </button>
      </div>

      {/* Exam Tabs */}
      {exams.length > 0 && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px' }}>
          {exams.map((exam) => {
            const active = selectedExam?._id === exam._id;
            return (
              <button
                key={exam._id}
                onClick={() => setSelectedExamId(exam._id)}
                className="btn"
                style={{
                  backgroundColor: active ? 'var(--accent-terracotta)' : 'var(--bg-surface)',
                  color: active ? '#FFFFFF' : 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span>{exam.title}</span>
                <span style={{ opacity: 0.8, fontSize: '12px' }}>({exam.plan.daysRemaining}d)</span>
              </button>
            );
          })}
        </div>
      )}

      {!selectedExam ? (
        <div className="card" style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-muted)' }}>
          <GraduationCap size={40} color="var(--accent-terracotta)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
            No Active Exam Roadmaps
          </h3>
          <p style={{ fontSize: '14px', maxWidth: '460px', margin: '8px auto 20px' }}>
            Add an upcoming exam, certification, or interview target to calculate your Feasibility Index (Φ) and 4-phase preparation schedule.
          </p>
          <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
            <Plus size={16} />
            <span>Create Exam Roadmap</span>
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Feasibility Alert Banner */}
          <div
            className="card"
            style={{
              backgroundColor: selectedExam.plan.isFeasible ? 'var(--state-retained-bg)' : 'var(--state-decay-bg)',
              border: `1.5px solid ${selectedExam.plan.isFeasible ? 'var(--state-retained)' : 'var(--state-decay)'}`,
              padding: '20px 24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              {selectedExam.plan.isFeasible ? (
                <CheckCircle2 size={24} color="var(--state-retained)" style={{ marginTop: '2px' }} />
              ) : (
                <AlertTriangle size={24} color="var(--state-decay)" style={{ marginTop: '2px' }} />
              )}
              <div>
                <h3 style={{ fontSize: '17px', fontWeight: 800, color: selectedExam.plan.isFeasible ? '#14532D' : '#7F1D1D' }}>
                  Feasibility Index Φ = {selectedExam.plan.feasibilityIndex} —{' '}
                  {selectedExam.plan.isFeasible ? 'Schedule Achievable' : 'Deficit Alert'}
                </h3>
                <p style={{ fontSize: '14px', color: selectedExam.plan.isFeasible ? '#166534' : '#991B1B', marginTop: '4px' }}>
                  {selectedExam.plan.alertMessage ||
                    `You have ${selectedExam.plan.totalAvailableHours}h available against ${selectedExam.plan.remainingRequiredHours}h remaining syllabus workload.`}
                </p>
              </div>
            </div>

            <button
              onClick={() => handleDeleteExam(selectedExam._id)}
              className="btn btn-outline"
              style={{ fontSize: '12px', color: 'var(--text-secondary)' }}
            >
              <Trash2 size={14} />
              <span>Delete</span>
            </button>
          </div>

          {/* Summary KPI Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
            <div className="card" style={{ padding: '18px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Days Remaining
              </div>
              <div style={{ fontSize: '26px', fontWeight: 800, marginTop: '4px' }}>
                {selectedExam.plan.daysRemaining}d
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                {new Date(selectedExam.examDate).toLocaleDateString()}
              </div>
            </div>

            <div className="card" style={{ padding: '18px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Weighted Readiness
              </div>
              <div style={{ fontSize: '26px', fontWeight: 800, marginTop: '4px', color: 'var(--accent-terracotta)' }}>
                {selectedExam.plan.readinessPercentage}%
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Target: {selectedExam.targetScore}%
              </div>
            </div>

            <div className="card" style={{ padding: '18px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Remaining Hours
              </div>
              <div style={{ fontSize: '26px', fontWeight: 800, marginTop: '4px' }}>
                {selectedExam.plan.remainingRequiredHours}h
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                {selectedExam.plan.totalAvailableHours}h inventory
              </div>
            </div>

            <div className="card" style={{ padding: '18px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Daily Pace
              </div>
              <div style={{ fontSize: '26px', fontWeight: 800, marginTop: '4px' }}>
                {selectedExam.dailyAvailableMinutes}m
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                {selectedExam.plan.recommendedExtraMinutesPerDay > 0
                  ? `+${selectedExam.plan.recommendedExtraMinutesPerDay}m needed`
                  : 'On track'}
              </div>
            </div>
          </div>

          {/* 4-Phase Backward Induction Roadmap */}
          <div className="card">
            <h2 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '16px' }}>
              4-Phase Backward Induction Timeline
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
              {selectedExam.plan.phases.map((phase) => (
                <div
                  key={phase.phaseNumber}
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: phase.isCurrent ? 'var(--accent-terracotta-glow)' : 'var(--bg-canvas)',
                    border: `1.5px solid ${phase.isCurrent ? 'var(--accent-terracotta)' : 'var(--border-subtle)'}`,
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 800, color: phase.isCurrent ? 'var(--accent-terracotta)' : 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Phase {phase.phaseNumber} {phase.isCurrent ? '• ACTIVE' : ''}
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 800, marginTop: '4px' }}>{phase.name}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{phase.windowLabel}</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px', lineHeight: 1.4 }}>
                    {phase.focusDirective}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Syllabus Weightage & Burn-Down Progress */}
          <div className="card">
            <h2 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '16px' }}>
              Syllabus Weightage & Daily Topic Quotas
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {selectedExam.syllabus.map((item) => {
                const alloc = selectedExam.plan.priorityAllocation.find((a) => a.itemId === item.itemId);
                return (
                  <div
                    key={item.itemId}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-canvas)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '220px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <span className="badge badge-LEARNING">Weight {item.weightage}/5</span>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Mastery: {alloc?.effectiveMastery || 0}%
                        </span>
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: 700 }}>{item.title}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span><Clock size={12} style={{ display: 'inline', marginRight: '4px' }} />Remaining: {alloc?.remainingHours ?? item.baseHours}h</span>
                        <span><Target size={12} style={{ display: 'inline', marginRight: '4px' }} />Quota: ~{alloc?.recommendedDailyMinutes ?? 0} min/day</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>
                        Completed Hrs:
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        max={200}
                        value={item.completedHours}
                        onChange={(e) => handleUpdateSyllabusHours(selectedExam, item.itemId, Number(e.target.value) || 0)}
                        style={{
                          width: '72px',
                          padding: '6px 8px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-medium)',
                          backgroundColor: 'var(--bg-surface)',
                          fontSize: '13px',
                          fontWeight: 700,
                        }}
                      />
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>/ {item.baseHours}h base</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mock Exam Logbook */}
          <div className="card">
            <h2 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '12px' }}>
              Timed Mock Exam Logs ({selectedExam.mockLogs?.length || 0})
            </h2>
            <form onSubmit={handleLogMock} style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Mock Title (e.g. Full Mock #1)"
                value={mockTitle}
                onChange={(e) => setMockTitle(e.target.value)}
                required
                style={{
                  flex: 1,
                  minWidth: '200px',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              />
              <input
                type="number"
                min={0}
                max={100}
                value={mockScore}
                onChange={(e) => setMockScore(Number(e.target.value))}
                style={{
                  width: '100px',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              />
              <button type="submit" className="btn btn-secondary">Log Mock Score</button>
            </form>

            {selectedExam.mockLogs?.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {selectedExam.mockLogs.map((m) => (
                  <div
                    key={m.logId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      backgroundColor: 'var(--bg-canvas)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '13px',
                    }}
                  >
                    <strong>{m.title}</strong>
                    <span style={{ fontWeight: 800, color: m.scorePercentage >= selectedExam.targetScore ? 'var(--state-retained)' : 'var(--accent-terracotta)' }}>
                      {m.scorePercentage}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Exam Modal */}
      {showCreateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(28, 25, 23, 0.5)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 120,
            padding: '16px',
          }}
        >
          <div className="card" style={{ width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Create Backward Exam Plan</h2>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'none' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleCreateExam} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Exam / Target Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. GATE CS 2027 / AWS Solutions Architect / Google Loop"
                  style={{ width: '100%', padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Exam Date</label>
                  <input
                    type="date"
                    required
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Daily Mins</label>
                  <input
                    type="number"
                    min={15}
                    max={720}
                    value={dailyMinutes}
                    onChange={(e) => setDailyMinutes(Number(e.target.value))}
                    style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Target Score %</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={targetScore}
                    onChange={(e) => setTargetScore(Number(e.target.value))}
                    style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700 }}>Syllabus Topics & Weightage</label>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: '11px', padding: '4px 10px' }}
                    onClick={() =>
                      setDraftSyllabus((prev) => [...prev, { title: '', topicId: '', weightage: 3, baseHours: 6 }])
                    }
                  >
                    + Add Row
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {draftSyllabus.map((row, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 70px 70px', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="Syllabus topic name"
                        value={row.title}
                        onChange={(e) =>
                          setDraftSyllabus((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                          )
                        }
                        style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }}
                      />
                      <select
                        value={row.topicId}
                        onChange={(e) => {
                          const tId = e.target.value;
                          const matched = topics.find((t) => t._id === tId);
                          setDraftSyllabus((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, topicId: tId, title: item.title || matched?.name || '' }
                                : item
                            )
                          );
                        }}
                        style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '12px' }}
                      >
                        <option value="">(Optional Topic Link)</option>
                        {topics.map((t) => (
                          <option key={t._id} value={t._id}>{t.name}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        title="Weightage 1-5"
                        value={row.weightage}
                        onChange={(e) =>
                          setDraftSyllabus((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, weightage: Number(e.target.value) } : item))
                          )
                        }
                        style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }}
                      />
                      <input
                        type="number"
                        min={0.5}
                        step={0.5}
                        title="Base Hours"
                        value={row.baseHours}
                        onChange={(e) =>
                          setDraftSyllabus((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, baseHours: Number(e.target.value) } : item))
                          )
                        }
                        style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <button type="submit" disabled={saving} className="btn btn-primary" style={{ marginTop: '8px', padding: '12px' }}>
                {saving ? 'Compiling Roadmap...' : 'Generate Backward Exam Plan'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

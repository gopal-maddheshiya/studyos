import React, { useState, useEffect } from 'react';
import { FolderKanban, Plus, CheckCircle2, ExternalLink, Trash2, Sparkles, X } from 'lucide-react';
import { api } from '../api/client.js';
import type { IProject, ITopic } from '../api/types.js';

export const ProjectsPage: React.FC = () => {
  const [projects, setProjects] = useState<IProject[]>([]);
  const [topics, setTopics] = useState<ITopic[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [draftMilestoneTitle, setDraftMilestoneTitle] = useState('Core Architecture & Implementation');
  const [draftTopicId, setDraftTopicId] = useState('');
  const [draftTaskTitle, setDraftTaskTitle] = useState('Implement baseline module & unit tests');
  const [creditedBanner, setCreditedBanner] = useState<string | null>(null);
  const [newTaskInputs, setNewTaskInputs] = useState<Record<string, string>>({});
  const [addingMsProjectId, setAddingMsProjectId] = useState<string | null>(null);
  const [newMsTitle, setNewMsTitle] = useState('');
  const [newMsTopicId, setNewMsTopicId] = useState('');

  const loadData = async () => {
    try {
      const [pRes, sRes] = await Promise.all([
        api.getProjects(),
        api.getSubjects().catch(() => ({ subjects: [] })),
      ]);
      setProjects(pRes.projects || []);
      setTopics((sRes.subjects || []).flatMap((s) => s.topics || []));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.getProjects(),
      api.getSubjects().catch(() => ({ subjects: [] })),
    ])
      .then(([pRes, sRes]) => {
        if (!mounted) return;
        setProjects(pRes.projects || []);
        setTopics((sRes.subjects || []).flatMap((s) => s.topics || []));
      })
      .catch(console.error);
    return () => {
      mounted = false;
    };
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await api.createProject({
        title: title.trim(),
        description: description.trim(),
        repoUrl: repoUrl.trim(),
        milestones: [
          {
            title: draftMilestoneTitle.trim() || 'Milestone 1',
            linkedTopicId: draftTopicId || null,
            tasks: draftTaskTitle.trim() ? [{ title: draftTaskTitle.trim(), completed: false, loggedMinutes: 0 }] : [],
          },
        ],
      });
      setShowCreateModal(false);
      setTitle('');
      setDescription('');
      setRepoUrl('');
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddTaskToMilestone = async (project: IProject, milestoneId: string) => {
    const key = `${project._id}:${milestoneId}`;
    const taskTitle = (newTaskInputs[key] || '').trim();
    if (!taskTitle) return;

    const updatedMilestones = project.milestones.map((m) => {
      if (m.milestoneId !== milestoneId) {
        return { ...m, linkedTopicId: m.linkedTopicId?._id || m.linkedTopicId || null };
      }
      return {
        ...m,
        linkedTopicId: m.linkedTopicId?._id || m.linkedTopicId || null,
        status: m.status === 'DONE' ? ('IN_PROGRESS' as const) : m.status,
        tasks: [
          ...(m.tasks || []),
          { taskId: `tsk_${Date.now()}`, title: taskTitle, completed: false, loggedMinutes: 0 },
        ],
      };
    });

    try {
      await api.updateProject(project._id, { milestones: updatedMilestones });
      setNewTaskInputs((prev) => ({ ...prev, [key]: '' }));
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddMilestoneToProject = async (project: IProject) => {
    if (!newMsTitle.trim()) return;
    const updatedMilestones = [
      ...project.milestones.map((m) => ({
        ...m,
        linkedTopicId: m.linkedTopicId?._id || m.linkedTopicId || null,
      })),
      {
        milestoneId: `ms_${Date.now()}`,
        title: newMsTitle.trim(),
        linkedTopicId: newMsTopicId || null,
        status: 'TODO' as const,
        evidenceCredited: false,
        tasks: [],
      },
    ];

    try {
      await api.updateProject(project._id, { milestones: updatedMilestones });
      setAddingMsProjectId(null);
      setNewMsTitle('');
      setNewMsTopicId('');
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleTask = async (project: IProject, milestoneId: string, taskId: string) => {
    const updatedMilestones = project.milestones.map((m) => {
      if (m.milestoneId !== milestoneId) return m;
      const tasks = m.tasks.map((t) => (t.taskId === taskId ? { ...t, completed: !t.completed } : t));
      const allDone = tasks.length > 0 && tasks.every((t) => t.completed);
      return {
        ...m,
        linkedTopicId: m.linkedTopicId?._id || m.linkedTopicId || null,
        status: allDone ? ('DONE' as const) : tasks.some((t) => t.completed) ? ('IN_PROGRESS' as const) : ('TODO' as const),
        tasks,
      };
    });

    try {
      const res = await api.updateProject(project._id, { milestones: updatedMilestones });
      if (res.creditedTopics?.length > 0) {
        setCreditedBanner(
          `Evidence Cross-Pollination: "${res.creditedTopics[0].name}" application score boosted (+15 pts) & mastery recalculated (${res.creditedTopics[0].masteryScore}%).`
        );
      }
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleMilestoneDone = async (project: IProject, milestoneId: string) => {
    const updatedMilestones = project.milestones.map((m) => {
      if (m.milestoneId !== milestoneId) return m;
      const nextStatus = m.status === 'DONE' ? ('IN_PROGRESS' as const) : ('DONE' as const);
      return {
        ...m,
        linkedTopicId: m.linkedTopicId?._id || m.linkedTopicId || null,
        status: nextStatus,
      };
    });

    try {
      const res = await api.updateProject(project._id, { milestones: updatedMilestones });
      if (res.creditedTopics?.length > 0) {
        setCreditedBanner(
          `Evidence Cross-Pollination: "${res.creditedTopics[0].name}" application score boosted (+15 pts) & mastery recalculated (${res.creditedTopics[0].masteryScore}%).`
        );
      }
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
            <FolderKanban size={22} color="var(--accent-terracotta)" />
            <h1 style={{ fontSize: '28px', fontWeight: 800 }}>Applied Projects & Milestones</h1>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
            Completing project milestones linked to StudyOS Topics automatically cross-pollinates practical application evidence.
          </p>
        </div>

        <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
          <Plus size={16} />
          <span>New Project</span>
        </button>
      </div>

      {creditedBanner && (
        <div
          className="card"
          style={{
            marginBottom: '24px',
            padding: '14px 18px',
            backgroundColor: 'var(--state-retained-bg)',
            border: '1px solid var(--state-retained)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#14532D', fontSize: '14px', fontWeight: 600 }}>
            <Sparkles size={18} color="var(--state-retained)" />
            <span>{creditedBanner}</span>
          </div>
          <button onClick={() => setCreditedBanner(null)} style={{ background: 'none' }}><X size={16} /></button>
        </div>
      )}

      {projects.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '52px', color: 'var(--text-muted)' }}>
          <FolderKanban size={40} color="var(--accent-terracotta)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>No Applied Projects Yet</h3>
          <p style={{ fontSize: '14px', maxWidth: '460px', margin: '8px auto 20px' }}>
            Link engineering projects and milestones to your Topics so shipped work directly proves Topic application mastery.
          </p>
          <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
            <Plus size={16} />
            <span>Create Project</span>
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {projects.map((proj) => {
            const doneMilestones = proj.milestones.filter((m) => m.status === 'DONE').length;
            const pct = proj.milestones.length > 0 ? Math.round((doneMilestones / proj.milestones.length) * 100) : 0;

            return (
              <div key={proj._id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span className="badge badge-ASSESSED">{proj.status}</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{doneMilestones}/{proj.milestones.length} Milestones</span>
                    </div>
                    <h2 style={{ fontSize: '20px', fontWeight: 800 }}>{proj.title}</h2>
                    {proj.description && <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>{proj.description}</p>}
                    {proj.repoUrl && (
                      <a href={proj.repoUrl} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: 'var(--accent-terracotta)', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '6px' }}>
                        <span>Repository</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                  <button onClick={() => api.deleteProject(proj._id).then(loadData)} className="btn btn-outline" style={{ fontSize: '12px' }}>
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="progress-bar-bg" style={{ marginBottom: '18px' }}>
                  <div className="progress-bar-fill" style={{ width: `${pct}%`, backgroundColor: 'var(--accent-terracotta)', height: '100%' }} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {proj.milestones.map((ms) => (
                    <div key={ms.milestoneId} style={{ padding: '14px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ fontSize: '15px' }}>{ms.title}</strong>
                            {ms.linkedTopicId && (
                              <span className="badge badge-RETAINED" style={{ fontSize: '10px' }}>
                                Topic: {ms.linkedTopicId.name || 'Linked'} {ms.evidenceCredited ? '✓ Evidence Credited' : ''}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          onClick={() => handleToggleMilestoneDone(proj, ms.milestoneId)}
                          className={ms.status === 'DONE' ? 'btn btn-primary' : 'btn btn-secondary'}
                          style={{ fontSize: '12px', padding: '6px 12px' }}
                        >
                          <CheckCircle2 size={14} />
                          <span>{ms.status === 'DONE' ? 'Milestone Completed' : 'Complete Milestone'}</span>
                        </button>
                      </div>

                      {ms.tasks?.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                          {ms.tasks.map((t) => (
                            <label key={t.taskId} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer', color: t.completed ? 'var(--text-muted)' : 'var(--text-primary)', textDecoration: t.completed ? 'line-through' : 'none' }}>
                              <input type="checkbox" checked={t.completed} onChange={() => handleToggleTask(proj, ms.milestoneId, t.taskId)} />
                              <span>{t.title}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      {/* Inline Add Task */}
                      <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                        <input
                          type="text"
                          placeholder="Add task to milestone..."
                          value={newTaskInputs[`${proj._id}:${ms.milestoneId}`] || ''}
                          onChange={(e) =>
                            setNewTaskInputs((prev) => ({
                              ...prev,
                              [`${proj._id}:${ms.milestoneId}`]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddTaskToMilestone(proj, ms.milestoneId);
                            }
                          }}
                          style={{
                            flex: 1,
                            padding: '6px 10px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-subtle)',
                            backgroundColor: 'var(--bg-surface)',
                            fontSize: '12px',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleAddTaskToMilestone(proj, ms.milestoneId)}
                          className="btn btn-secondary"
                          style={{ fontSize: '11px', padding: '5px 10px' }}
                        >
                          + Task
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Inline Add Milestone */}
                  {addingMsProjectId === proj._id ? (
                    <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--bg-canvas)', border: '1px dashed var(--accent-terracotta)', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        placeholder="New milestone title..."
                        value={newMsTitle}
                        onChange={(e) => setNewMsTitle(e.target.value)}
                        style={{ flex: 2, minWidth: '180px', padding: '7px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }}
                      />
                      <select
                        value={newMsTopicId}
                        onChange={(e) => setNewMsTopicId(e.target.value)}
                        style={{ flex: 1, minWidth: '140px', padding: '7px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '12px' }}
                      >
                        <option value="">(Optional Topic)</option>
                        {topics.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                      </select>
                      <button type="button" onClick={() => handleAddMilestoneToProject(proj)} className="btn btn-primary" style={{ fontSize: '12px' }}>Save</button>
                      <button type="button" onClick={() => setAddingMsProjectId(null)} className="btn btn-secondary" style={{ fontSize: '12px' }}>Cancel</button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingMsProjectId(proj._id)}
                      className="btn btn-outline"
                      style={{ alignSelf: 'flex-start', fontSize: '12px' }}
                    >
                      <Plus size={14} />
                      <span>Add Milestone</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(28, 25, 23, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120, padding: '16px' }}>
          <div className="card" style={{ width: '100%', maxWidth: '540px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Create Applied Project</h2>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'none' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleCreateProject} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input type="text" required placeholder="Project Title (e.g. Distributed Cache Layer)" value={title} onChange={(e) => setTitle(e.target.value)} style={{ padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
              <textarea rows={2} placeholder="Short engineering objective..." value={description} onChange={(e) => setDescription(e.target.value)} style={{ padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
              <input type="url" placeholder="Repository URL (optional)" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} style={{ padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />

              <div style={{ padding: '12px', backgroundColor: 'var(--bg-canvas)', borderRadius: 'var(--radius-sm)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)' }}>Initial Milestone & Topic Evidence Link</div>
                <input type="text" placeholder="Milestone Title" value={draftMilestoneTitle} onChange={(e) => setDraftMilestoneTitle(e.target.value)} style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }} />
                <select value={draftTopicId} onChange={(e) => setDraftTopicId(e.target.value)} style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }}>
                  <option value="">(Optional Topic for Cross-Pollination)</option>
                  {topics.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                </select>
                <input type="text" placeholder="First Task" value={draftTaskTitle} onChange={(e) => setDraftTaskTitle(e.target.value)} style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }} />
              </div>

              <button type="submit" className="btn btn-primary" style={{ padding: '12px', marginTop: '4px' }}>Create Project</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Code,
  Brain,
  Play,
  Sparkles,
  Save,
  Plus,
  X,
  CheckCircle2,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../api/client.js';
import type { ISubject, ITopic } from '../api/types.js';

interface ConceptLabPageProps {
  onStartSession: (topicId: string, topicName: string) => void;
  onLaunchQuiz: (topicId: string, topicName: string) => void;
  refreshKey?: number;
}

export const ConceptLabPage: React.FC<ConceptLabPageProps> = ({
  onStartSession,
  onLaunchQuiz,
  refreshKey = 0,
}) => {
  const [subjects, setSubjects] = useState<ISubject[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<ITopic | null>(null);
  const [labData, setLabData] = useState<any | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  // Editable fields
  const [notes, setNotes] = useState<string>('');
  const [intuition, setIntuition] = useState<string>('');
  const [timeComplexity, setTimeComplexity] = useState<string>('O(N)');
  const [spaceComplexity, setSpaceComplexity] = useState<string>('O(1)');
  const [codeSnippet, setCodeSnippet] = useState<string>('');
  const [codeLang, setCodeLang] = useState<string>('python');

  // Create Subject / Topic modal states
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubColor, setNewSubColor] = useState('#C25E3E');

  const [showTopicModalForSubject, setShowTopicModalForSubject] = useState<string | null>(null);
  const [newTopicName, setNewTopicName] = useState('');

  const selectTopic = useCallback(async (topic: ITopic) => {
    setSelectedTopic(topic);
    setSavedNotice(false);
    try {
      const data = await api.getTopicLab(topic._id);
      setLabData(data);
      setNotes(data.conceptLab?.personalNotes || '');
      setIntuition(data.conceptLab?.intuition || '');
      setTimeComplexity(data.conceptLab?.complexity?.time || 'O(N)');
      setSpaceComplexity(data.conceptLab?.complexity?.space || 'O(1)');
      setCodeSnippet(data.conceptLab?.codeSnippets?.[0]?.code || '');
      setCodeLang(data.conceptLab?.codeSnippets?.[0]?.language || 'python');
    } catch (err) {
      console.error(err);
    }
  }, []);

  const refreshHierarchy = useCallback(async () => {
    try {
      const res = await api.getSubjects();
      setSubjects(res.subjects);
      return res.subjects;
    } catch (err) {
      console.error(err);
      return [];
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getSubjects()
      .then((res) => {
        if (!active) return;
        setSubjects(res.subjects);
        if (res.subjects.length > 0 && res.subjects[0].topics.length > 0) {
          selectTopic(res.subjects[0].topics[0]);
        }
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [selectTopic, refreshKey]);

  const handleDeleteSubject = async (subjectId: string, name: string) => {
    if (!window.confirm(`Delete subject "${name}" and all its topics?`)) return;
    try {
      await api.deleteSubject(subjectId);
      const updated = await refreshHierarchy();
      if (selectedTopic?.subjectId === subjectId) {
        const nextTopic = updated.flatMap((s) => s.topics)[0] || null;
        if (nextTopic) {
          await selectTopic(nextTopic);
        } else {
          setSelectedTopic(null);
          setLabData(null);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTopic = async (topic: ITopic) => {
    if (!window.confirm(`Delete topic "${topic.name}"?`)) return;
    try {
      await api.deleteTopic(topic._id);
      const updated = await refreshHierarchy();
      const nextTopic = updated.flatMap((s) => s.topics)[0] || null;
      if (nextTopic) {
        await selectTopic(nextTopic);
      } else {
        setSelectedTopic(null);
        setLabData(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    try {
      await api.createSubject({ name: newSubName.trim(), color: newSubColor });
      setShowSubjectModal(false);
      setNewSubName('');
      await refreshHierarchy();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showTopicModalForSubject || !newTopicName.trim()) return;
    try {
      const res = await api.createTopic({
        subjectId: showTopicModalForSubject,
        name: newTopicName.trim(),
      });
      setShowTopicModalForSubject(null);
      setNewTopicName('');
      await refreshHierarchy();
      await selectTopic(res.topic);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedTopic) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await api.updateTopicLab(selectedTopic._id, {
        personalNotes: notes,
        intuition,
        complexity: {
          time: timeComplexity,
          space: spaceComplexity,
          explanation: labData?.conceptLab?.complexity?.explanation || '',
        },
        codeSnippets: codeSnippet.trim()
          ? [
              {
                language: codeLang,
                title: labData?.conceptLab?.codeSnippets?.[0]?.title || 'Canonical Implementation',
                code: codeSnippet,
              },
            ]
          : [],
      });
      setSavedNotice(true);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Secondary Sidebar: Subjects & Topics Tree */}
      <div
        style={{
          width: '320px',
          borderRight: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
          padding: '24px 16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Knowledge Base</h2>
          <button
            onClick={() => setShowSubjectModal(true)}
            className="btn btn-secondary"
            style={{ fontSize: '12px', padding: '5px 10px' }}
          >
            <Plus size={14} />
            <span>Subject</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {subjects.map((sub) => (
            <div key={sub._id}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '13px',
                  fontWeight: 800,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  marginBottom: '8px',
                  paddingLeft: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: sub.color }} />
                  <span>{sub.name}</span>
                </div>
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <button
                    onClick={() => setShowTopicModalForSubject(sub._id)}
                    title="Add Topic to Subject"
                    style={{ background: 'none', color: 'var(--accent-terracotta)', padding: '2px 4px' }}
                  >
                    <Plus size={14} />
                  </button>
                  <button
                    onClick={() => handleDeleteSubject(sub._id, sub.name)}
                    title="Delete Subject"
                    style={{ background: 'none', color: 'var(--text-muted)', padding: '2px 4px' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {sub.topics.map((t) => {
                  const isSelected = selectedTopic?._id === t._id;
                  return (
                    <button
                      key={t._id}
                      onClick={() => selectTopic(t)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: isSelected ? 'var(--bg-canvas)' : 'transparent',
                        border: `1px solid ${isSelected ? 'var(--border-medium)' : 'transparent'}`,
                        textAlign: 'left',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <span style={{ fontSize: '13px', fontWeight: isSelected ? 700 : 500, color: 'var(--text-primary)' }}>
                        {t.name}
                      </span>
                      <span className={`badge badge-${t.lifecycleStatus}`} style={{ fontSize: '10px' }}>
                        {t.lifecycleStatus}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Workspace Pane: Concept Lab Deep Dive */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '32px 48px', backgroundColor: 'var(--bg-canvas)' }}>
        {selectedTopic ? (
          <div style={{ maxWidth: '960px', margin: '0 auto' }}>
            {/* Top Header Card */}
            <div
              className="card"
              style={{
                marginBottom: '28px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '16px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                  <span className={`badge badge-${selectedTopic.lifecycleStatus}`}>
                    {selectedTopic.lifecycleStatus}
                  </span>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    Stability: {selectedTopic.stabilityDays}d • {selectedTopic.totalStudyMinutes} mins logged
                  </span>
                </div>
                <h1 style={{ fontSize: '26px', fontWeight: 800 }}>{selectedTopic.name}</h1>
              </div>

              {/* Action CTAs */}
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  onClick={() => onStartSession(selectedTopic._id, selectedTopic.name)}
                  className="btn btn-secondary"
                >
                  <Play size={16} />
                  <span>Start Focus Session</span>
                </button>

                <button
                  onClick={() => onLaunchQuiz(selectedTopic._id, selectedTopic.name)}
                  className="btn btn-primary"
                >
                  <Sparkles size={16} />
                  <span>Diagnostic Quiz</span>
                </button>

                <button
                  onClick={() => handleDeleteTopic(selectedTopic)}
                  title="Delete Topic"
                  className="btn btn-outline"
                  style={{ padding: '8px 10px', color: 'var(--state-decay)' }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            {/* Evidence Radar / Metrics Breakdown */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '16px',
                marginBottom: '28px',
              }}
            >
              <div className="card" style={{ padding: '16px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Comprehension (25%)
                </div>
                <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px', color: 'var(--text-primary)' }}>
                  {labData?.evidence?.breakdown?.comprehension || selectedTopic.comprehensionScore || 0}%
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  AI Quiz accuracy
                </div>
              </div>

              <div className="card" style={{ padding: '16px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Application (35%)
                </div>
                <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px', color: 'var(--text-primary)' }}>
                  {labData?.evidence?.breakdown?.application || selectedTopic.applicationScore || 0}%
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Practical code drills
                </div>
              </div>

              <div className="card" style={{ padding: '16px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Retention (30%)
                </div>
                <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px', color: 'var(--text-primary)' }}>
                  {labData?.evidence?.breakdown?.retention || selectedTopic.retentionScore || 0}%
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Decay-calibrated recall
                </div>
              </div>

              <div className="card" style={{ padding: '16px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Mastery Index
                </div>
                <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px', color: 'var(--accent-terracotta)' }}>
                  {labData?.evidence?.masteryScore || selectedTopic.masteryScore || 0}%
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Evidence weighted
                </div>
              </div>
            </div>

            {/* Core Intuition & Invariants */}
            <div className="card" style={{ marginBottom: '28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <Brain size={18} color="var(--accent-terracotta)" />
                <h3 style={{ fontSize: '17px', fontWeight: 800 }}>Core Intuition & Search Invariant</h3>
              </div>
              <textarea
                value={intuition}
                onChange={(e) => setIntuition(e.target.value)}
                rows={5}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  fontFamily: 'inherit',
                  fontSize: '14px',
                  lineHeight: 1.6,
                  resize: 'vertical',
                  backgroundColor: 'var(--bg-canvas)',
                  outline: 'none',
                }}
              />
            </div>

            {/* Canonical Code & Complexity */}
            <div className="card" style={{ marginBottom: '28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Code size={18} color="var(--accent-terracotta)" />
                  <h3 style={{ fontSize: '17px', fontWeight: 800 }}>Canonical Code & Complexity</h3>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={timeComplexity}
                    onChange={(e) => setTimeComplexity(e.target.value)}
                    placeholder="Time: O(...)"
                    style={{ width: '110px', padding: '5px 8px', fontSize: '12px', fontFamily: 'var(--font-mono)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                  <input
                    type="text"
                    value={spaceComplexity}
                    onChange={(e) => setSpaceComplexity(e.target.value)}
                    placeholder="Space: O(...)"
                    style={{ width: '110px', padding: '5px 8px', fontSize: '12px', fontFamily: 'var(--font-mono)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                  <select
                    value={codeLang}
                    onChange={(e) => setCodeLang(e.target.value)}
                    style={{ padding: '5px 8px', fontSize: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
                  >
                    <option value="python">python</option>
                    <option value="typescript">typescript</option>
                    <option value="cpp">cpp</option>
                    <option value="java">java</option>
                  </select>
                </div>
              </div>

              <textarea
                value={codeSnippet}
                onChange={(e) => setCodeSnippet(e.target.value)}
                rows={8}
                placeholder="Paste canonical template or reference solution..."
                style={{
                  width: '100%',
                  backgroundColor: '#1E1B18',
                  color: '#F5F5F4',
                  padding: '16px',
                  borderRadius: 'var(--radius-sm)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '13px',
                  lineHeight: 1.6,
                  border: '1px solid var(--border-subtle)',
                  resize: 'vertical',
                }}
              />
            </div>

            {/* Personal Notes Editor */}
            <div className="card" style={{ marginBottom: '28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BookOpen size={18} color="var(--accent-terracotta)" />
                  <h3 style={{ fontSize: '17px', fontWeight: 800 }}>Personal Insights & Edge Cases</h3>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {savedNotice && (
                    <span style={{ fontSize: '12px', color: 'var(--state-retained)', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                      <CheckCircle2 size={14} /> Saved
                    </span>
                  )}
                  <button onClick={handleSaveNotes} disabled={saving} className="btn btn-primary" style={{ fontSize: '12px' }}>
                    <Save size={14} />
                    <span>{saving ? 'Saving...' : 'Save Lab Changes'}</span>
                  </button>
                </div>
              </div>

              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={6}
                placeholder="Record critical edge case failures, off-by-one takeaways, and personal Gotchas..."
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  fontFamily: 'inherit',
                  fontSize: '14px',
                  lineHeight: 1.6,
                  resize: 'vertical',
                  backgroundColor: 'var(--bg-canvas)',
                  outline: 'none',
                }}
              />
            </div>

            {/* Topic-Linked Mistakes */}
            {labData?.mistakes?.length > 0 && (
              <div className="card" style={{ marginBottom: '28px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                  <AlertTriangle size={18} color="var(--state-decay)" />
                  <h3 style={{ fontSize: '17px', fontWeight: 800 }}>
                    Topic Mistakes ({labData.mistakes.length})
                  </h3>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {labData.mistakes.map((m: any) => (
                    <div
                      key={m._id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-canvas)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span className="badge badge-LEARNING" style={{ fontSize: '10px' }}>{m.rootCause}</span>
                        <span className={`badge badge-${m.status}`} style={{ fontSize: '10px' }}>{m.status}</span>
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: 600 }}>{m.prompt}</div>
                      <div style={{ fontSize: '12px', color: 'var(--accent-terracotta)', marginTop: '4px', fontWeight: 600 }}>
                        Rule: {m.oneLineRule}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '64px', color: 'var(--text-muted)' }}>
            Select or create a topic from the left sidebar to enter the Concept Lab.
          </div>
        )}
      </div>

      {/* Create Subject Modal */}
      {showSubjectModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(28, 25, 23, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120, padding: '16px' }}>
          <div className="card" style={{ width: '100%', maxWidth: '420px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 800 }}>New Subject</h3>
              <button onClick={() => setShowSubjectModal(false)} style={{ background: 'none' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateSubject} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input type="text" required placeholder="Subject Name (e.g. Operating Systems)" value={newSubName} onChange={(e) => setNewSubName(e.target.value)} style={{ padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px' }}>
                <label>Accent Color:</label>
                <input type="color" value={newSubColor} onChange={(e) => setNewSubColor(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary">Create Subject</button>
            </form>
          </div>
        </div>
      )}

      {/* Create Topic Modal */}
      {showTopicModalForSubject && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(28, 25, 23, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120, padding: '16px' }}>
          <div className="card" style={{ width: '100%', maxWidth: '420px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 800 }}>New Topic</h3>
              <button onClick={() => setShowTopicModalForSubject(null)} style={{ background: 'none' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateTopic} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input type="text" required placeholder="Topic Name (e.g. Dijkstra's Shortest Path)" value={newTopicName} onChange={(e) => setNewTopicName(e.target.value)} style={{ padding: '10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
              <button type="submit" className="btn btn-primary">Create Topic & Concept Lab</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

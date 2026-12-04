import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, CheckCircle, XCircle, Plus, X } from 'lucide-react';
import { api } from '../api/client.js';
import type { IMistake, ITopic } from '../api/types.js';

export const MistakeVaultPage: React.FC = () => {
  const [mistakes, setMistakes] = useState<IMistake[]>([]);
  const [stats, setStats] = useState<any | null>(null);
  const [topics, setTopics] = useState<ITopic[]>([]);
  const [selectedRootCause, setSelectedRootCause] = useState<string>('');
  const [showModal, setShowModal] = useState(false);

  // Manual mistake fields
  const [topicId, setTopicId] = useState('');
  const [prompt, setPrompt] = useState('');
  const [userAttempt, setUserAttempt] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [rootCause, setRootCause] = useState('EDGE_CASE_BLINDNESS');
  const [oneLineRule, setOneLineRule] = useState('');

  const loadMistakes = useCallback(async (cause?: string) => {
    try {
      const res = await api.getMistakes({ rootCause: cause || undefined });
      setMistakes(res.mistakes);
      setStats(res.stats);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getMistakes({ rootCause: selectedRootCause || undefined }),
      api.getSubjects().catch(() => ({ subjects: [] })),
    ])
      .then(([res, subRes]) => {
        if (!active) return;
        setMistakes(res.mistakes);
        setStats(res.stats);
        const allTopics = (subRes.subjects || []).flatMap((s) => s.topics || []);
        setTopics(allTopics);
        if (allTopics.length > 0 && !topicId) {
          setTopicId(allTopics[0]._id);
        }
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [selectedRootCause, topicId]);

  const handleCreateMistake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicId || !prompt.trim() || !correctAnswer.trim() || !oneLineRule.trim()) return;
    try {
      await api.createMistake({
        topicId,
        origin: 'PRACTICE',
        prompt: prompt.trim(),
        userErroneousAnswer: userAttempt.trim(),
        correctAnswer: correctAnswer.trim(),
        rootCause,
        oneLineRule: oneLineRule.trim(),
      });
      setShowModal(false);
      setPrompt('');
      setUserAttempt('');
      setCorrectAnswer('');
      setOneLineRule('');
      await loadMistakes(selectedRootCause);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDrill = async (mistakeId: string, passed: boolean) => {
    try {
      await api.drillMistake(mistakeId, passed);
      await loadMistakes(selectedRootCause);
    } catch (err) {
      console.error(err);
    }
  };

  const rootCauses = [
    { key: '', label: 'All Causes' },
    { key: 'EDGE_CASE_BLINDNESS', label: 'Edge Case Blindness' },
    { key: 'CONCEPTUAL_GAP', label: 'Conceptual Gap' },
    { key: 'EXECUTION_SLIP', label: 'Execution Slip' },
    { key: 'TIME_COMPLEXITY_EXCEEDED', label: 'Complexity Exceeded' },
  ];

  return (
    <div style={{ padding: '32px 40px', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <AlertTriangle size={20} color="var(--accent-terracotta)" />
            <h1 style={{ fontSize: '28px', fontWeight: 800 }}>The Mistake Vault</h1>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
            "Mistakes are the highest-signal learning data in existence." Every failure routes here and requires 2 consecutive passed drills to resolve.
          </p>
        </div>

        <button onClick={() => setShowModal(true)} className="btn btn-primary">
          <Plus size={16} />
          <span>Log Manual Mistake</span>
        </button>
      </div>

      {/* Stats Counter Bar */}
      <div
        className="card"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '16px',
          marginBottom: '28px',
          textAlign: 'center',
        }}
      >
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Active Flaws
          </div>
          <div style={{ fontSize: '24px', fontWeight: 800, marginTop: '2px', color: 'var(--state-decay)' }}>
            {stats?.active || 0}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            On Probation (1 Pass)
          </div>
          <div style={{ fontSize: '24px', fontWeight: 800, marginTop: '2px', color: 'var(--state-learning)' }}>
            {stats?.probation || 0}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Liquidated & Resolved
          </div>
          <div style={{ fontSize: '24px', fontWeight: 800, marginTop: '2px', color: 'var(--state-mastered)' }}>
            {stats?.resolved || 0}
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {rootCauses.map((rc) => (
          <button
            key={rc.key}
            onClick={() => setSelectedRootCause(rc.key)}
            className="btn"
            style={{
              backgroundColor: selectedRootCause === rc.key ? 'var(--accent-terracotta)' : 'var(--bg-surface)',
              color: selectedRootCause === rc.key ? '#FFFFFF' : 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
              fontSize: '13px',
              padding: '6px 14px',
            }}
          >
            {rc.label}
          </button>
        ))}
      </div>

      {/* Mistake Entries */}
      {mistakes.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
          <CheckCircle size={36} color="var(--state-retained)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
            Zero Mistakes Logged in this Category
          </h3>
          <p style={{ fontSize: '14px', marginTop: '4px' }}>
            Diagnostic quizzes and contests automatically capture failed questions here.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {mistakes.map((m) => (
            <div key={m._id} className="card" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                <div>
                  <span className="badge badge-LEARNING" style={{ marginRight: '8px' }}>
                    {m.rootCause}
                  </span>
                  <span className={`badge badge-${m.status}`}>
                    {m.status} ({m.consecutivePasses}/2 Passes)
                  </span>
                </div>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Origin: {m.origin}
                </span>
              </div>

              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px', lineHeight: 1.4 }}>
                {m.prompt}
              </h3>

              {m.codeSnippet && (
                <pre
                  style={{
                    backgroundColor: '#1E1B18',
                    color: '#F5F5F4',
                    padding: '12px',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '12px',
                    marginBottom: '14px',
                    overflowX: 'auto',
                  }}
                >
                  <code>{m.codeSnippet}</code>
                </pre>
              )}

              {/* Takeaway Rule Pill */}
              <div
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderLeft: '3px solid var(--accent-terracotta)',
                  padding: '10px 14px',
                  borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  marginBottom: '16px',
                }}
              >
                One-Line Rule: "{m.oneLineRule}"
              </div>

              {/* Drill Re-Test Actions */}
              {m.status !== 'RESOLVED' && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: '14px' }}>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    Re-test yourself: Did you recall this rule correctly?
                  </span>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => handleDrill(m._id, true)}
                      className="btn btn-secondary"
                      style={{ fontSize: '12px', padding: '6px 12px', color: 'var(--state-retained)' }}
                    >
                      <CheckCircle size={14} />
                      <span>Pass Drill (+1)</span>
                    </button>
                    <button
                      onClick={() => handleDrill(m._id, false)}
                      className="btn btn-secondary"
                      style={{ fontSize: '12px', padding: '6px 12px', color: 'var(--state-decay)' }}
                    >
                      <XCircle size={14} />
                      <span>Fail Drill (Reset)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Log Manual Mistake Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(28, 25, 23, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120, padding: '16px' }}>
          <div className="card" style={{ width: '100%', maxWidth: '520px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '19px', fontWeight: 800 }}>Log Practice / Contest Mistake</h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleCreateMistake} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <select value={topicId} onChange={(e) => setTopicId(e.target.value)} required style={{ padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                  <option value="">Select Topic...</option>
                  {topics.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                </select>
                <select value={rootCause} onChange={(e) => setRootCause(e.target.value)} style={{ padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                  <option value="EDGE_CASE_BLINDNESS">Edge Case Blindness</option>
                  <option value="CONCEPTUAL_GAP">Conceptual Gap</option>
                  <option value="EXECUTION_SLIP">Execution Slip</option>
                  <option value="TIME_COMPLEXITY_EXCEEDED">Complexity Exceeded</option>
                  <option value="PATTERN_MISIDENTIFICATION">Pattern Misidentification</option>
                </select>
              </div>
              <input type="text" required placeholder="Question / Problem Context" value={prompt} onChange={(e) => setPrompt(e.target.value)} style={{ padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
              <input type="text" placeholder="Your Erroneous Attempt" value={userAttempt} onChange={(e) => setUserAttempt(e.target.value)} style={{ padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
              <input type="text" required placeholder="Verified Correct Solution / Approach" value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} style={{ padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
              <input type="text" required placeholder="Mandatory One-Line Invariant Rule" value={oneLineRule} onChange={(e) => setOneLineRule(e.target.value)} style={{ padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
              <button type="submit" className="btn btn-primary" style={{ padding: '12px' }}>Add to Mistake Vault</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

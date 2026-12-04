import React, { useState, useEffect } from 'react';
import { Trophy, Plus, CheckCircle2, Trash2, ExternalLink, X, AlertTriangle } from 'lucide-react';
import { api } from '../api/client.js';
import type { IContest, IUpsolveQueueItem, ITopic, ContestPlatform } from '../api/types.js';

export const ContestsPage: React.FC = () => {
  const [contests, setContests] = useState<IContest[]>([]);
  const [upsolveQueue, setUpsolveQueue] = useState<IUpsolveQueueItem[]>([]);
  const [stats, setStats] = useState({ totalContests: 0, netRatingDelta: 0, solveRate: 0, pendingUpsolveCount: 0 });
  const [topics, setTopics] = useState<ITopic[]>([]);
  const [activeTab, setActiveTab] = useState<'ledger' | 'upsolve'>('ledger');
  const [showLogModal, setShowLogModal] = useState(false);

  // Create contest state
  const [platform, setPlatform] = useState<ContestPlatform>('LEETCODE');
  const [contestName, setContestName] = useState('');
  const [rank, setRank] = useState<number>(1200);
  const [ratingBefore, setRatingBefore] = useState<number>(1550);
  const [ratingAfter, setRatingAfter] = useState<number>(1585);
  const [attempted, setAttempted] = useState<number>(4);
  const [solved, setSolved] = useState<number>(2);
  const [unsolvedDrafts, setUnsolvedDrafts] = useState<
    Array<{ title: string; difficulty: 'EASY' | 'MEDIUM' | 'HARD'; problemUrl: string; topicId: string }>
  >([{ title: '', difficulty: 'HARD', problemUrl: '', topicId: '' }]);

  // Resolve upsolve modal
  const [resolvingItem, setResolvingItem] = useState<IUpsolveQueueItem | null>(null);
  const [resolveTopicId, setResolveTopicId] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [logMistake, setLogMistake] = useState(true);
  const [rootCause, setRootCause] = useState('PATTERN_MISIDENTIFICATION');
  const [oneLineRule, setOneLineRule] = useState('');

  const loadData = async () => {
    try {
      const [cRes, subRes] = await Promise.all([
        api.getContests(),
        api.getSubjects().catch(() => ({ subjects: [] })),
      ]);
      setContests(cRes.contests || []);
      setUpsolveQueue(cRes.upsolveQueue || []);
      setStats(cRes.stats || { totalContests: 0, netRatingDelta: 0, solveRate: 0, pendingUpsolveCount: 0 });
      setTopics((subRes.subjects || []).flatMap((s) => s.topics || []));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.getContests(),
      api.getSubjects().catch(() => ({ subjects: [] })),
    ])
      .then(([cRes, subRes]) => {
        if (!mounted) return;
        setContests(cRes.contests || []);
        setUpsolveQueue(cRes.upsolveQueue || []);
        setStats(cRes.stats || { totalContests: 0, netRatingDelta: 0, solveRate: 0, pendingUpsolveCount: 0 });
        setTopics((subRes.subjects || []).flatMap((s) => s.topics || []));
      })
      .catch(console.error);
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogContest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contestName.trim()) return;
    try {
      await api.createContest({
        platform,
        contestName: contestName.trim(),
        rank,
        ratingBefore,
        ratingAfter,
        problemsAttempted: attempted,
        problemsSolved: solved,
        upsolveProblems: unsolvedDrafts
          .filter((p) => p.title.trim())
          .map((p) => ({
            title: p.title.trim(),
            difficulty: p.difficulty,
            problemUrl: p.problemUrl.trim(),
            topicId: p.topicId || null,
          })),
      });
      setShowLogModal(false);
      setContestName('');
      setUnsolvedDrafts([{ title: '', difficulty: 'HARD', problemUrl: '', topicId: '' }]);
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleResolveUpsolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingItem) return;
    try {
      await api.resolveUpsolveProblem(resolvingItem.contestId, resolvingItem.problemId, {
        topicId: resolveTopicId || undefined,
        resolutionNotes,
        logMistake:
          logMistake && resolveTopicId
            ? {
                rootCause,
                oneLineRule: oneLineRule.trim() || `Verify key invariant on ${resolvingItem.title}`,
                correctAnswer: resolutionNotes || 'Accepted upsolve approach',
              }
            : undefined,
      });
      setResolvingItem(null);
      setResolutionNotes('');
      setOneLineRule('');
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
            <Trophy size={22} color="var(--accent-terracotta)" />
            <h1 style={{ fontSize: '28px', fontWeight: 800 }}>Contest Hub & Upsolving Protocol</h1>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
            Track competitive contests and route unsolved problems into your Topic Evidence & Mistake Vault pipeline.
          </p>
        </div>

        <button onClick={() => setShowLogModal(true)} className="btn btn-primary">
          <Plus size={16} />
          <span>Log Contest</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '28px' }}>
        <div className="card" style={{ padding: '18px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Contests Logged
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, marginTop: '4px' }}>{stats.totalContests}</div>
        </div>
        <div className="card" style={{ padding: '18px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Net Rating Delta
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, marginTop: '4px', color: stats.netRatingDelta >= 0 ? 'var(--state-retained)' : 'var(--state-decay)' }}>
            {stats.netRatingDelta >= 0 ? `+${stats.netRatingDelta}` : stats.netRatingDelta}
          </div>
        </div>
        <div className="card" style={{ padding: '18px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Live Solve Rate
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, marginTop: '4px' }}>{stats.solveRate}%</div>
        </div>
        <div className="card" style={{ padding: '18px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Pending Upsolve
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, marginTop: '4px', color: 'var(--accent-terracotta)' }}>
            {stats.pendingUpsolveCount}
          </div>
        </div>
      </div>

      {/* Tab Switch */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        <button
          onClick={() => setActiveTab('ledger')}
          className="btn"
          style={{
            backgroundColor: activeTab === 'ledger' ? 'var(--accent-terracotta)' : 'var(--bg-surface)',
            color: activeTab === 'ledger' ? '#FFFFFF' : 'var(--text-secondary)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          Contest Ledger ({contests.length})
        </button>
        <button
          onClick={() => setActiveTab('upsolve')}
          className="btn"
          style={{
            backgroundColor: activeTab === 'upsolve' ? 'var(--accent-terracotta)' : 'var(--bg-surface)',
            color: activeTab === 'upsolve' ? '#FFFFFF' : 'var(--text-secondary)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          Upsolving Queue ({upsolveQueue.length})
        </button>
      </div>

      {activeTab === 'ledger' ? (
        contests.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
            No contests logged yet. Record your latest LeetCode, Codeforces, or AtCoder contest.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {contests.map((c) => {
              const delta = (c.ratingAfter || 0) - (c.ratingBefore || 0);
              return (
                <div key={c._id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span className="badge badge-ASSESSED">{c.platform}</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {new Date(c.contestDate).toLocaleDateString()} • Rank #{c.rank || 'N/A'}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '18px', fontWeight: 800 }}>{c.contestName}</h3>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      Solved {c.problemsSolved}/{c.problemsAttempted} • Rating: {c.ratingBefore} → {c.ratingAfter} (
                      <strong style={{ color: delta >= 0 ? 'var(--state-retained)' : 'var(--state-decay)' }}>
                        {delta >= 0 ? `+${delta}` : delta}
                      </strong>
                      )
                    </div>
                  </div>
                  <button
                    onClick={() => api.deleteContest(c._id).then(loadData)}
                    className="btn btn-outline"
                    style={{ fontSize: '12px' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )
      ) : upsolveQueue.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
          <CheckCircle2 size={36} color="var(--state-retained)" style={{ margin: '0 auto 10px' }} />
          All contest problems have been upsolved!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {upsolveQueue.map((item) => (
            <div key={`${item.contestId}-${item.problemId}`} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span className="badge badge-LEARNING">{item.difficulty}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {item.platform} • {item.contestName}
                  </span>
                </div>
                <h3 style={{ fontSize: '17px', fontWeight: 800 }}>{item.title}</h3>
                {item.problemUrl && (
                  <a href={item.problemUrl} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: 'var(--accent-terracotta)', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                    <span>Open Problem</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>

              <button
                onClick={() => {
                  setResolvingItem(item);
                  setResolveTopicId(item.topicId?._id || item.topicId || '');
                }}
                className="btn btn-primary"
              >
                <CheckCircle2 size={16} />
                <span>Mark Upsolved</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Log Contest Modal */}
      {showLogModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(28, 25, 23, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120, padding: '16px' }}>
          <div className="card" style={{ width: '100%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Log Competitive Contest</h2>
              <button onClick={() => setShowLogModal(false)} style={{ background: 'none' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleLogContest} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Platform</label>
                  <select value={platform} onChange={(e) => setPlatform(e.target.value as ContestPlatform)} style={{ width: '100%', padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                    <option value="LEETCODE">LeetCode</option>
                    <option value="CODEFORCES">Codeforces</option>
                    <option value="ATCODER">AtCoder</option>
                    <option value="HACKERRANK">HackerRank</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Contest Name</label>
                  <input type="text" required value={contestName} onChange={(e) => setContestName(e.target.value)} placeholder="Weekly Contest 430" style={{ width: '100%', padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700 }}>Rank</label>
                  <input type="number" value={rank} onChange={(e) => setRank(Number(e.target.value))} style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700 }}>Before</label>
                  <input type="number" value={ratingBefore} onChange={(e) => setRatingBefore(Number(e.target.value))} style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700 }}>After</label>
                  <input type="number" value={ratingAfter} onChange={(e) => setRatingAfter(Number(e.target.value))} style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700 }}>Attempted</label>
                  <input type="number" value={attempted} onChange={(e) => setAttempted(Number(e.target.value))} style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700 }}>Solved</label>
                  <input type="number" value={solved} onChange={(e) => setSolved(Number(e.target.value))} style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700 }}>Unsolved Problems (Auto-Queued for Upsolving)</label>
                  <button type="button" className="btn btn-secondary" style={{ fontSize: '11px', padding: '4px 10px' }} onClick={() => setUnsolvedDrafts((prev) => [...prev, { title: '', difficulty: 'MEDIUM', problemUrl: '', topicId: '' }])}>+ Add Problem</button>
                </div>
                {unsolvedDrafts.map((p, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.5fr', gap: '8px', marginBottom: '8px' }}>
                    <input type="text" placeholder="Problem Title" value={p.title} onChange={(e) => setUnsolvedDrafts((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))} style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }} />
                    <select value={p.difficulty} onChange={(e) => setUnsolvedDrafts((prev) => prev.map((x, i) => (i === idx ? { ...x, difficulty: e.target.value as any } : x)))} style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '12px' }}>
                      <option value="EASY">EASY</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HARD">HARD</option>
                    </select>
                    <select value={p.topicId} onChange={(e) => setUnsolvedDrafts((prev) => prev.map((x, i) => (i === idx ? { ...x, topicId: e.target.value } : x)))} style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '12px' }}>
                      <option value="">Topic Tag...</option>
                      {topics.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                    </select>
                  </div>
                ))}
              </div>

              <button type="submit" className="btn btn-primary" style={{ padding: '12px' }}>Save Contest Entry</button>
            </form>
          </div>
        </div>
      )}

      {/* Resolve Upsolve Modal */}
      {resolvingItem && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(28, 25, 23, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120, padding: '16px' }}>
          <div className="card" style={{ width: '100%', maxWidth: '520px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '19px', fontWeight: 800 }}>Complete Upsolve: {resolvingItem.title}</h2>
              <button onClick={() => setResolvingItem(null)} style={{ background: 'none' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleResolveUpsolve} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Link Core Topic (Credits Application Evidence)</label>
                <select value={resolveTopicId} onChange={(e) => setResolveTopicId(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                  <option value="">Select Topic...</option>
                  {topics.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Accepted Solution Notes</label>
                <textarea rows={3} value={resolutionNotes} onChange={(e) => setResolutionNotes(e.target.value)} placeholder="Key trick / transition recurrence..." style={{ width: '100%', padding: '9px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }} />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
                <input type="checkbox" checked={logMistake} onChange={(e) => setLogMistake(e.target.checked)} />
                <AlertTriangle size={15} color="var(--accent-terracotta)" />
                <span>Log Root Cause in Mistake Vault (requires Topic link)</span>
              </label>

              {logMistake && resolveTopicId && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', backgroundColor: 'var(--bg-canvas)', borderRadius: 'var(--radius-sm)' }}>
                  <select value={rootCause} onChange={(e) => setRootCause(e.target.value)} style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }}>
                    <option value="PATTERN_MISIDENTIFICATION">Pattern Misidentification</option>
                    <option value="EDGE_CASE_BLINDNESS">Edge Case Blindness</option>
                    <option value="CONCEPTUAL_GAP">Conceptual Gap</option>
                    <option value="TIME_COMPLEXITY_EXCEEDED">Time Complexity Exceeded</option>
                    <option value="EXECUTION_SLIP">Execution Slip</option>
                  </select>
                  <input type="text" placeholder="One-Line Invariant Rule..." value={oneLineRule} onChange={(e) => setOneLineRule(e.target.value)} style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }} />
                </div>
              )}

              <button type="submit" className="btn btn-primary" style={{ padding: '12px' }}>Confirm Upsolve & Credit Evidence</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

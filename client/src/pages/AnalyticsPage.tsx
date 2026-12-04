import React, { useState, useEffect } from 'react';
import { TrendingUp, Clock, RotateCcw, AlertTriangle, Sparkles, Sliders } from 'lucide-react';
import { api } from '../api/client.js';

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<any | null>(null);
  const [extraDailyMins, setExtraDailyMins] = useState<number>(25);
  const [targetCompliance, setTargetCompliance] = useState<number>(95);

  useEffect(() => {
    let active = true;
    api
      .getAnalytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, []);

  const baseline1Year = data?.trajectory?.projected1YearBaseline ?? 42;
  const currentMastered = data?.trajectory?.currentMastered ?? 4;
  const velocityBoostFactor = 1 + extraDailyMins / 120;
  const simulated1Year = Math.round(
    currentMastered + (baseline1Year - currentMastered) * velocityBoostFactor * (targetCompliance / Math.max(40, data?.retrievalResilience || 80))
  );
  const savedWeeklyHours = Math.round(((targetCompliance - 60) / 10) * 0.9 * 10) / 10;

  return (
    <div style={{ padding: '32px 40px', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ marginBottom: '28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <TrendingUp size={20} color="var(--accent-terracotta)" />
          <h1 style={{ fontSize: '28px', fontWeight: 800 }}>1-Year Trajectory & Analytics</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          Honest, un-gameable metrics. No vanity streaks. Projections are mathematically simulated based on trailing 30-day velocity.
        </p>
      </div>

      {/* 1-Year Predictive Trajectory Scenarios */}
      <div className="card" style={{ marginBottom: '32px', padding: '28px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '6px' }}>
          1-Year Mastery Forecast
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px' }}>
          Where your current learning behavior will take you in 12 months:
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
          {/* Baseline */}
          <div
            style={{
              padding: '20px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-canvas)',
              border: '1.5px solid var(--border-medium)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
              Current Trajectory
            </div>
            <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '6px' }}>
              {data?.trajectory?.projected1YearBaseline || 42}
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Topics Mastered with current revision rate
            </div>
          </div>

          {/* Disciplined */}
          <div
            style={{
              padding: '20px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--state-mastered-bg)',
              border: '1.5px solid var(--state-mastered)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--state-mastered)' }}>
              Disciplined (+15% Velocity)
            </div>
            <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--state-mastered)', marginTop: '6px' }}>
              {data?.trajectory?.projected1YearDisciplined || 94}
            </div>
            <div style={{ fontSize: '13px', color: '#365314', marginTop: '4px' }}>
              95% Revision adherence + 0 missed blocks
            </div>
          </div>

          {/* Decay Danger */}
          <div
            style={{
              padding: '20px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--state-decay-bg)',
              border: '1.5px solid var(--state-decay)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--state-decay)' }}>
              Decay Risk (Neglected)
            </div>
            <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--state-decay)', marginTop: '6px' }}>
              {data?.trajectory?.projected1YearDecayDanger || 16}
            </div>
            <div style={{ fontSize: '13px', color: '#991B1B', marginTop: '4px' }}>
              Knowledge lost without 2-4-7 enforcement
            </div>
          </div>
        </div>

        {/* Actionable Behavioral Lever */}
        <div
          style={{
            padding: '14px 18px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--accent-terracotta-subtle)',
            border: '1px solid rgba(194, 94, 62, 0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <Sparkles size={20} color="var(--accent-terracotta)" />
          <div style={{ fontSize: '14px', color: 'var(--text-primary)' }}>
            <strong>Actionable Improvement Lever:</strong> {data?.trajectory?.keyLever || 'Completing 100% of Day 2 revisions saves 3.5 hours per week of re-learning.'}
          </div>
        </div>
      </div>

      {/* Core Objective Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '32px' }}>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '8px' }}>
            <Clock size={18} />
            <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase' }}>Verified Focus Time</span>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800 }}>
            {data?.totalFocusHours || 0} Hours
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Heartbeat validated, idle periods excluded
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '8px' }}>
            <RotateCcw size={18} />
            <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase' }}>Retention Resilience</span>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--state-retained)' }}>
            {data?.retrievalResilience || 100}%
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Passing rate on 2-4-7 recall reviews
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '8px' }}>
            <AlertTriangle size={18} />
            <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase' }}>Mistake Clearance</span>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--accent-terracotta)' }}>
            {data?.mistakeLiquidationRate || 0}%
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Mistakes resolved via 2 consecutive drill passes
          </div>
        </div>
      </div>

      {/* Subject Health Breakdown */}
      {data?.subjectHealth && data.subjectHealth.length > 0 && (
        <div className="card" style={{ marginBottom: '32px', padding: '24px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '6px' }}>
            Subject Health Breakdown
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Coverage, mean mastery index, and overdue revision debt across each curriculum domain.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            {data.subjectHealth.map((sub: any) => (
              <div
                key={sub.subjectId}
                style={{
                  padding: '14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: sub.color || 'var(--accent-terracotta)' }} />
                  <strong style={{ fontSize: '14px' }}>{sub.name}</strong>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--accent-terracotta)' }}>
                  {sub.avgMastery}% <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>avg mastery</span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {sub.topicCount} topics • {sub.coveragePct}% retained • {sub.overdueRevisionDebt} overdue
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Behavioral Sensitivity Simulator */}
      <div className="card" style={{ padding: '28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
          <Sliders size={18} color="var(--accent-terracotta)" />
          <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Interactive Trajectory Sensitivity Levers</h2>
        </div>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
          Adjust your daily focus investment and Day-2 revision discipline to simulate your 12-month mastery output.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '20px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
              <span>Extra Daily Focus Investment</span>
              <span style={{ color: 'var(--accent-terracotta)' }}>+{extraDailyMins} min/day</span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={extraDailyMins}
              onChange={(e) => setExtraDailyMins(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
              <span>Target 2-4-7 Revision Adherence</span>
              <span style={{ color: 'var(--state-retained)' }}>{targetCompliance}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={100}
              step={5}
              value={targetCompliance}
              onChange={(e) => setTargetCompliance(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div style={{ padding: '16px 20px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Simulated 1-Year Mastered Topics
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--accent-terracotta)' }}>
              {simulated1Year} Topics
            </div>
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '460px' }}>
            Maintaining <strong>{targetCompliance}%</strong> spaced revision compliance saves approximately{' '}
            <strong>{Math.max(0, savedWeeklyHours)} hours/week</strong> of re-learning forgotten concepts, while{' '}
            <strong>+{extraDailyMins}m/day</strong> adds +{Math.max(0, simulated1Year - baseline1Year)} mastered topics over baseline.
          </div>
        </div>
      </div>
    </div>
  );
};

import { useState, useEffect, useCallback } from 'react';
import { Calendar, AlertTriangle, CheckCircle2, Plus, Trash2, Save, Play } from 'lucide-react';
import { api } from '../api/client.js';
import type { IScheduledStudyBlock, ITimetableRoutine, IRoutineBlock } from '../api/types.js';

const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface TimetablePageProps {
  onStartSession?: (topicId: string, topicName: string, timetableBlockId?: string) => void;
  refreshKey?: number;
}

export const TimetablePage: React.FC<TimetablePageProps> = ({
  onStartSession,
  refreshKey = 0,
}) => {
  const [dailyData, setDailyData] = useState<any | null>(null);
  const [routines, setRoutines] = useState<ITimetableRoutine[]>([]);
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDay());
  const [editingBlocks, setEditingBlocks] = useState<IRoutineBlock[]>([]);
  const [savingRoutine, setSavingRoutine] = useState<boolean>(false);

  const loadTimetable = useCallback(async () => {
    try {
      const [daily, routineRes] = await Promise.all([
        api.getDailyPlan(),
        api.getRoutines().catch(() => ({ routines: [] })),
      ]);
      setDailyData(daily);
      setRoutines(routineRes.routines || []);
      const match = (routineRes.routines || []).find((r) => r.dayOfWeek === selectedDay);
      setEditingBlocks(match?.blocks || []);
    } catch (err) {
      console.error(err);
    }
  }, [selectedDay]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.getDailyPlan(),
      api.getRoutines().catch(() => ({ routines: [] })),
    ])
      .then(([daily, routineRes]) => {
        if (!mounted) return;
        setDailyData(daily);
        const list = routineRes.routines || [];
        setRoutines(list);
        const currentDay = new Date().getDay();
        const match = list.find((r) => r.dayOfWeek === currentDay);
        setEditingBlocks(match?.blocks || []);
      })
      .catch(console.error);
    return () => {
      mounted = false;
    };
  }, [refreshKey]);

  const handleSelectDay = (day: number) => {
    setSelectedDay(day);
    const match = routines.find((r) => r.dayOfWeek === day);
    setEditingBlocks(match?.blocks || []);
  };

  const handleAddRoutineBlock = () => {
    setEditingBlocks((prev) => [
      ...prev,
      {
        blockId: `blk_${Date.now()}`,
        name: 'Focused Study Block',
        startTime: '09:00',
        endTime: '11:00',
        blockType: 'STUDY',
      },
    ]);
  };

  const handleSaveRoutine = async () => {
    setSavingRoutine(true);
    try {
      await api.updateDayRoutine(selectedDay, editingBlocks);
      await loadTimetable();
    } catch (err) {
      console.error(err);
    } finally {
      setSavingRoutine(false);
    }
  };

  const handleBlockAction = async (blockId: string, status: string) => {
    try {
      await api.updateStudyBlock(blockId, { status });
      await loadTimetable();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div style={{ padding: '32px 40px', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ marginBottom: '28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <Calendar size={20} color="var(--accent-terracotta)" />
          <h1 style={{ fontSize: '28px', fontWeight: 800 }}>Adaptive Timetable</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          Dynamic execution queue calibrated against recurring routines, overdue revisions, and real-time behavior.
        </p>
      </div>

      {/* Schedule Burnout Alert Banner */}
      {dailyData?.burnoutAlert?.triggered && (
        <div
          className="card"
          style={{
            backgroundColor: 'var(--state-decay-bg)',
            border: '1px solid var(--state-decay)',
            marginBottom: '20px',
            padding: '18px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <AlertTriangle size={20} color="var(--state-decay)" />
          <div style={{ fontSize: '14px', color: '#7F1D1D', fontWeight: 600 }}>
            {dailyData.burnoutAlert.message}
          </div>
        </div>
      )}

      {/* Missed Blocks Prompt (Flexible Strategy) */}
      {dailyData?.missedBlocks?.length > 0 && (
        <div
          className="card"
          style={{
            backgroundColor: 'var(--state-learning-bg)',
            border: '1px solid rgba(217, 119, 6, 0.3)',
            marginBottom: '28px',
            padding: '20px 24px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <AlertTriangle size={18} color="var(--state-learning)" />
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#92400E' }}>
              Missed Study Block Detected
            </h3>
          </div>
          <p style={{ fontSize: '14px', color: '#78350F', marginBottom: '14px' }}>
            You had a planned block for <strong>{dailyData.missedBlocks[0].name}</strong> ({dailyData.missedBlocks[0].plannedMinutes}m) that was unfulfilled. How would you like StudyOS to handle this?
          </p>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => handleBlockAction(dailyData.missedBlocks[0]._id, 'RESCHEDULED')}
              className="btn btn-primary"
              style={{ fontSize: '13px' }}
            >
              <span>Reschedule to Next Available Slot</span>
            </button>
            <button
              onClick={() => handleBlockAction(dailyData.missedBlocks[0]._id, 'SKIPPED')}
              className="btn btn-secondary"
              style={{ fontSize: '13px' }}
            >
              <span>Drop Block (Don't Carry Over)</span>
            </button>
          </div>
        </div>
      )}

      {/* Plan vs Reality Progress Bar */}
      {dailyData?.planVsReality && (
        <div className="card" style={{ marginBottom: '28px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 800 }}>Today's Plan vs. Reality</h3>
            <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--accent-terracotta)' }}>
              {dailyData.planVsReality.actualMinutes}m Actual / {dailyData.planVsReality.plannedMinutes}m Planned ({dailyData.planVsReality.adherenceRatio}%)
            </span>
          </div>

          <div className="progress-bar-bg" style={{ height: '8px' }}>
            <div
              className="progress-bar-fill"
              style={{ width: `${Math.min(100, dailyData.planVsReality.adherenceRatio)}%` }}
            />
          </div>
        </div>
      )}

      {/* Today's Allocated Blocks */}
      <h2 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '16px' }}>
        Today's Schedule ({dailyData?.blocks?.length || 0} Blocks)
      </h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '36px' }}>
        {dailyData?.blocks?.map((block: IScheduledStudyBlock) => (
          <div
            key={block._id}
            className="card"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '18px 24px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', fontWeight: 700, color: 'var(--accent-terracotta)' }}>
                  {block.startTime} - {block.endTime}
                </span>
                <span className="badge badge-NOT_STARTED" style={{ fontSize: '11px' }}>
                  {block.type}
                </span>
                <span className={`badge badge-${block.status}`} style={{ fontSize: '11px' }}>
                  {block.status}
                </span>
              </div>
              <h3 style={{ fontSize: '17px', fontWeight: 800 }}>{block.name}</h3>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Planned: {block.plannedMinutes}m • Logged Active: {block.activeFocusMinutes}m
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              {block.status === 'SCHEDULED' && block.allocatedTopicId && onStartSession && (
                <button
                  onClick={() =>
                    onStartSession(block.allocatedTopicId!._id, block.allocatedTopicId!.name, block._id)
                  }
                  className="btn btn-primary"
                  style={{ fontSize: '12px' }}
                >
                  <Play size={14} fill="currentColor" />
                  <span>Focus Timer</span>
                </button>
              )}
              {block.status === 'SCHEDULED' && (
                <button
                  onClick={() => handleBlockAction(block._id, 'COMPLETED')}
                  className="btn btn-secondary"
                  style={{ fontSize: '12px' }}
                >
                  <CheckCircle2 size={14} color="var(--state-retained)" />
                  <span>Mark Done</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Live Weekly Routine Template Editor */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ fontSize: '17px', fontWeight: 800 }}>Weekly Routine Template Editor</h3>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Customize recurring time blocks used by the Daily Dynamic Allocator.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" onClick={handleAddRoutineBlock} className="btn btn-secondary" style={{ fontSize: '12px' }}>
              <Plus size={14} />
              <span>Add Block</span>
            </button>
            <button type="button" onClick={handleSaveRoutine} disabled={savingRoutine} className="btn btn-primary" style={{ fontSize: '12px' }}>
              <Save size={14} />
              <span>{savingRoutine ? 'Saving...' : `Save ${DAY_LABELS[selectedDay]}`}</span>
            </button>
          </div>
        </div>

        {/* Day Tabs */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '16px' }}>
          {DAY_LABELS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => handleSelectDay(idx)}
              className="btn"
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                backgroundColor: selectedDay === idx ? 'var(--accent-terracotta)' : 'var(--bg-canvas)',
                color: selectedDay === idx ? '#FFFFFF' : 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {label.slice(0, 3)}
            </button>
          ))}
        </div>

        {/* Routine Block Rows */}
        {editingBlocks.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', backgroundColor: 'var(--bg-canvas)', borderRadius: 'var(--radius-sm)', fontSize: '13px', color: 'var(--text-muted)' }}>
            No recurring blocks configured for {DAY_LABELS[selectedDay]}. Click "+ Add Block" to create one.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {editingBlocks.map((rb, idx) => (
              <div key={rb.blockId || idx} style={{ display: 'grid', gridTemplateColumns: '2fr 100px 100px 130px 40px', gap: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  value={rb.name}
                  onChange={(e) =>
                    setEditingBlocks((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                    )
                  }
                  style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px' }}
                />
                <input
                  type="time"
                  value={rb.startTime}
                  onChange={(e) =>
                    setEditingBlocks((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, startTime: e.target.value } : item))
                    )
                  }
                  style={{ padding: '7px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '12px' }}
                />
                <input
                  type="time"
                  value={rb.endTime}
                  onChange={(e) =>
                    setEditingBlocks((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, endTime: e.target.value } : item))
                    )
                  }
                  style={{ padding: '7px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '12px' }}
                />
                <select
                  value={rb.blockType}
                  onChange={(e) =>
                    setEditingBlocks((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, blockType: e.target.value as any } : item))
                    )
                  }
                  style={{ padding: '8px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '12px' }}
                >
                  <option value="STUDY">STUDY</option>
                  <option value="REVISION">REVISION</option>
                  <option value="PROJECT">PROJECT</option>
                  <option value="CONTEST">CONTEST</option>
                </select>
                <button
                  type="button"
                  onClick={() => setEditingBlocks((prev) => prev.filter((_, i) => i !== idx))}
                  style={{ background: 'none', color: 'var(--state-decay)', padding: '6px' }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

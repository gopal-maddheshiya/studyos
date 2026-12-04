import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Play, X } from 'lucide-react';
import { api } from '../api/client.js';
import type { ITopic } from '../api/types.js';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onStartSession: (topicId: string, topicName: string) => void;
}

const ROUTES = [
  { path: '/', label: 'Mission Control (Dashboard)', category: 'Navigate' },
  { path: '/topics', label: 'Concept Lab & Knowledge Base', category: 'Navigate' },
  { path: '/revisions', label: 'Spaced Revision Queue', category: 'Navigate' },
  { path: '/timetable', label: 'Adaptive Daily Timetable', category: 'Navigate' },
  { path: '/mistakes', label: 'The Mistake Vault', category: 'Navigate' },
  { path: '/exams', label: 'Backward Induction Exam Planner', category: 'Navigate' },
  { path: '/contests', label: 'Contest Hub & Upsolving Queue', category: 'Navigate' },
  { path: '/projects', label: 'Applied Projects & Milestones', category: 'Navigate' },
  { path: '/analytics', label: '1-Year Trajectory & Analytics', category: 'Navigate' },
  { path: '/settings', label: 'Workspace Settings & Algorithm', category: 'Navigate' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onStartSession,
}) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [topics, setTopics] = useState<ITopic[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    api
      .getSubjects()
      .then((res) => {
        if (!active) return;
        setTopics((res.subjects || []).flatMap((s) => s.topics || []));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const matchedRoutes = ROUTES.filter((r) => !q || r.label.toLowerCase().includes(q));
  const matchedTopics = topics
    .filter((t) => !q || t.name.toLowerCase().includes(q))
    .slice(0, 6);

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(28, 25, 23, 0.45)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '10vh',
        zIndex: 150,
        paddingLeft: '16px',
        paddingRight: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card"
        style={{ width: '100%', maxWidth: '580px', padding: 0, overflow: 'hidden', boxShadow: 'var(--shadow-lg)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
          <Search size={18} color="var(--text-muted)" />
          <input
            autoFocus
            type="text"
            placeholder="Jump to page or launch focus session on topic..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              fontSize: '15px',
              backgroundColor: 'transparent',
              color: 'var(--text-primary)',
            }}
          />
          <button onClick={onClose} style={{ background: 'none', color: 'var(--text-muted)' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ maxHeight: '380px', overflowY: 'auto', padding: '10px' }}>
          {matchedTopics.length > 0 && (
            <div style={{ marginBottom: '12px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', padding: '4px 10px' }}>
                Topics — Quick Launch Focus
              </div>
              {matchedTopics.map((topic) => (
                <div
                  key={topic._id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                  }}
                >
                  <div>
                    <span style={{ fontSize: '14px', fontWeight: 600 }}>{topic.name}</span>
                    <span className={`badge badge-${topic.lifecycleStatus}`} style={{ fontSize: '10px', marginLeft: '8px' }}>
                      {topic.lifecycleStatus}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      onStartSession(topic._id, topic.name);
                      onClose();
                    }}
                    className="btn btn-secondary"
                    style={{ fontSize: '11px', padding: '4px 10px' }}
                  >
                    <Play size={12} />
                    <span>Focus</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', padding: '4px 10px' }}>
              Navigation
            </div>
            {matchedRoutes.map((route) => (
              <button
                key={route.path}
                onClick={() => {
                  navigate(route.path);
                  onClose();
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'transparent',
                  textAlign: 'left',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                <span>{route.label}</span>
                <ArrowRight size={14} color="var(--text-muted)" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

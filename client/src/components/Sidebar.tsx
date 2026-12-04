import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Compass,
  BookOpen,
  RotateCcw,
  Calendar,
  AlertTriangle,
  TrendingUp,
  BrainCircuit,
  GraduationCap,
  Trophy,
  FolderKanban,
  Settings,
  Bell,
  Search,
  LogOut,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/authContextStore.js';
import { api } from '../api/client.js';
import type { IInAppNotification } from '../api/types.js';

interface SidebarProps {
  activeSession: { topicName: string; elapsedMinutes: number } | null;
  onOpenCommandPalette: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeSession, onOpenCommandPalette }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<IInAppNotification[]>([]);
  const [inQuietHours, setInQuietHours] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getNotifications()
      .then((res) => {
        if (!active) return;
        setNotifications(res.notifications || []);
        setInQuietHours(Boolean(res.inQuietHours));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const navItems = [
    { to: '/', label: 'Mission Control', icon: Compass },
    { to: '/topics', label: 'Concept Lab', icon: BookOpen },
    { to: '/revisions', label: 'Spaced Revision', icon: RotateCcw },
    { to: '/timetable', label: 'Daily Timetable', icon: Calendar },
    { to: '/mistakes', label: 'Mistake Vault', icon: AlertTriangle },
    { to: '/exams', label: 'Exam Planner', icon: GraduationCap },
    { to: '/contests', label: 'Contest Hub', icon: Trophy },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    { to: '/analytics', label: '1-Year Trajectory', icon: TrendingUp },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const mobileNavItems = [
    { to: '/', label: 'Home', icon: Compass },
    { to: '/topics', label: 'Lab', icon: BookOpen },
    { to: '/revisions', label: 'Revise', icon: RotateCcw },
    { to: '/exams', label: 'Exams', icon: GraduationCap },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <>
      <aside
        className="desktop-sidebar"
        style={{
          width: '260px',
          backgroundColor: 'var(--bg-surface)',
          borderRight: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          position: 'sticky',
          top: 0,
          zIndex: 20,
          flexShrink: 0,
        }}
      >
        {/* Brand Header + Notification Bell */}
        <div
          style={{
            padding: '20px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--accent-terracotta)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <BrainCircuit size={20} strokeWidth={2.2} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '17px', letterSpacing: '-0.03em', lineHeight: 1.1 }}>
                Study<span style={{ color: 'var(--accent-terracotta)' }}>OS</span>
              </div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                Evidence Learning
              </div>
            </div>
          </div>

          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              style={{
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: '7px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}
            >
              <Bell size={16} color="var(--text-secondary)" />
              {notifications.length > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    minWidth: '16px',
                    height: '16px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--accent-terracotta)',
                    color: '#FFFFFF',
                    fontSize: '10px',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px',
                  }}
                >
                  {notifications.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="card"
                style={{
                  position: 'absolute',
                  left: 0,
                  top: '42px',
                  width: '300px',
                  padding: '14px',
                  zIndex: 90,
                  boxShadow: 'var(--shadow-lg)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                    Actionable Alerts
                  </span>
                  {inQuietHours && (
                    <span style={{ fontSize: '10px', display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                      <Moon size={11} /> Quiet Hours
                    </span>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', padding: '8px 0' }}>
                    All caught up! Zero pending decay alerts.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          navigate(n.actionPath);
                          setNotifOpen(false);
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '8px 10px',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--bg-canvas)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div style={{ fontSize: '12px', fontWeight: 700, color: n.severity === 'CRITICAL' ? 'var(--state-decay)' : 'var(--text-primary)' }}>
                          {n.title}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {n.message}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Cmd+K Quick Launcher */}
        <div style={{ padding: '12px 12px 4px' }}>
          <button
            onClick={onOpenCommandPalette}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
              fontSize: '12px',
              color: 'var(--text-muted)',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Search size={13} />
              <span>Quick Jump...</span>
            </span>
            <kbd style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', border: '1px solid var(--border-medium)' }}>
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Navigation Links */}
        <nav style={{ padding: '8px 12px', flex: 1, display: 'flex', flexDirection: 'column', gap: '2px', overflowY: 'auto' }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '13.5px',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? 'var(--accent-terracotta)' : 'var(--text-secondary)',
                  backgroundColor: isActive ? 'var(--accent-terracotta-glow)' : 'transparent',
                  transition: 'all 0.15s ease',
                })}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Active Focus Session Widget */}
        {activeSession && (
          <div
            style={{
              margin: '0 12px 8px',
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: 'var(--accent-terracotta)',
                }}
              />
              <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--accent-terracotta)', textTransform: 'uppercase' }}>
                Focusing Now
              </span>
            </div>
            <div style={{ fontWeight: 600, fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {activeSession.topicName}
            </div>
          </div>
        )}

        {/* User Footer + Logout */}
        <div
          style={{
            padding: '12px 14px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.name || 'Learner'}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {user?.preferences?.spacedAlgorithm || 'RULE_2_4_7'} • {user?.timezone || 'UTC'}
            </div>
          </div>
          <button
            onClick={() => logout()}
            title="Sign Out"
            className="btn btn-outline"
            style={{ padding: '6px 8px', flexShrink: 0 }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (< 768px) */}
      <nav className="mobile-bottom-nav">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              style={({ isActive }) => ({
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
                fontSize: '10px',
                fontWeight: isActive ? 700 : 500,
                color: isActive ? 'var(--accent-terracotta)' : 'var(--text-secondary)',
                padding: '6px 4px',
              })}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </>
  );
};

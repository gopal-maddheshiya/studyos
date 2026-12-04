import React, { useState } from 'react';
import { Settings, Globe, Brain, Bell, Download, CheckCircle2, AlertCircle, Save, Lock, Trash2 } from 'lucide-react';
import { useAuth } from '../context/authContextStore.js';
import { api } from '../api/client.js';
import type { SpacedAlgorithmType, MissedBlockStrategy } from '../api/types.js';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'America/Chicago',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Australia/Sydney',
];

export const SettingsPage: React.FC = () => {
  const { user, updatePreferences, logout } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'Asia/Kolkata');
  const [spacedAlgorithm, setSpacedAlgorithm] = useState<SpacedAlgorithmType>(
    user?.preferences?.spacedAlgorithm || 'RULE_2_4_7'
  );
  const [missedBlockStrategy, setMissedBlockStrategy] = useState<MissedBlockStrategy>(
    user?.preferences?.missedBlockStrategy || 'PROMPT'
  );
  const [quietStart, setQuietStart] = useState(user?.preferences?.quietHours?.start || '22:00');
  const [quietEnd, setQuietEnd] = useState(user?.preferences?.quietHours?.end || '07:30');
  const [notifEmail, setNotifEmail] = useState(user?.preferences?.notifications?.email ?? true);
  const [notifTelegram, setNotifTelegram] = useState(user?.preferences?.notifications?.telegram ?? false);
  const [notifWebPush, setNotifWebPush] = useState(user?.preferences?.notifications?.webPush ?? true);

  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Security / Account Danger Zone
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      await updatePreferences({
        name,
        timezone,
        preferences: {
          spacedAlgorithm,
          missedBlockStrategy,
          quietHours: { start: quietStart, end: quietEnd },
          notifications: { email: notifEmail, telegram: notifTelegram, webPush: notifWebPush },
        },
      });
      setStatusMsg({ type: 'success', text: 'Preferences saved and active immediately.' });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to update settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const archive = await api.exportUserData();
      const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `studyos-export-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to export user archive.' });
    } finally {
      setExporting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg({ type: 'success', text: 'Password updated successfully.' });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to update password.' });
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm('Permanently delete your account and all study records? This cannot be undone.')) {
      return;
    }
    setStatusMsg(null);
    try {
      await api.deleteAccount(deletePassword);
      await logout();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to delete account.' });
    }
  };

  return (
    <div style={{ padding: '32px 40px', maxWidth: '900px', margin: '0 auto' }}>
      <div style={{ marginBottom: '28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <Settings size={20} color="var(--accent-terracotta)" />
          <h1 style={{ fontSize: '28px', fontWeight: 800 }}>Workspace Settings</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          Configure localized civil-day boundaries, pluggable spaced repetition engines, quiet hours, and data exports.
        </p>
      </div>

      {statusMsg && (
        <div
          className="card"
          style={{
            marginBottom: '20px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: statusMsg.type === 'success' ? 'var(--state-retained-bg)' : 'var(--state-decay-bg)',
            color: statusMsg.type === 'success' ? 'var(--state-retained)' : 'var(--state-decay)',
          }}
        >
          {statusMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span style={{ fontSize: '14px', fontWeight: 600 }}>{statusMsg.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Profile & Timezone */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <Globe size={18} color="var(--accent-terracotta)" />
            <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Profile & Civil-Midnight Timezone</h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
                Display Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                  fontSize: '14px',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
                IANA Timezone
              </label>
              <select
                value={COMMON_TIMEZONES.includes(timezone) ? timezone : 'CUSTOM'}
                onChange={(e) => {
                  if (e.target.value !== 'CUSTOM') setTimezone(e.target.value);
                }}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                  fontSize: '14px',
                  marginBottom: '6px',
                }}
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
                {!COMMON_TIMEZONES.includes(timezone) && <option value="CUSTOM">{timezone}</option>}
              </select>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="e.g. Asia/Kolkata"
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  fontSize: '12px',
                }}
              />
            </div>
          </div>
        </div>

        {/* Spaced Repetition Engine Selection */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <Brain size={18} color="var(--accent-terracotta)" />
            <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Spaced Repetition & Scheduling Algorithm</h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '18px' }}>
            {[
              {
                id: 'RULE_2_4_7' as SpacedAlgorithmType,
                title: '2-4-7 Protocol',
                desc: 'Deterministic Day 2 -> Day 4 -> Day 7 consolidation + stability decay.',
              },
              {
                id: 'SM_2' as SpacedAlgorithmType,
                title: 'SuperMemo SM-2',
                desc: 'Classic ease-factor intervals scaled by retrieval confidence rating.',
              },
              {
                id: 'FSRS' as SpacedAlgorithmType,
                title: 'FSRS v4 Engine',
                desc: 'Adaptive stability & 90% retrievability curve with difficulty tuning.',
              },
            ].map((algo) => {
              const selected = spacedAlgorithm === algo.id;
              return (
                <button
                  key={algo.id}
                  type="button"
                  onClick={() => setSpacedAlgorithm(algo.id)}
                  style={{
                    textAlign: 'left',
                    padding: '14px',
                    borderRadius: 'var(--radius-sm)',
                    border: `1.5px solid ${selected ? 'var(--accent-terracotta)' : 'var(--border-subtle)'}`,
                    backgroundColor: selected ? 'var(--accent-terracotta-glow)' : 'var(--bg-canvas)',
                  }}
                >
                  <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)' }}>{algo.title}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px', lineHeight: 1.4 }}>
                    {algo.desc}
                  </div>
                </button>
              );
            })}
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
              Missed Timetable Block Handling
            </label>
            <div style={{ display: 'flex', gap: '12px' }}>
              {(['PROMPT', 'AUTO_PUSH'] as MissedBlockStrategy[]).map((strat) => (
                <button
                  key={strat}
                  type="button"
                  onClick={() => setMissedBlockStrategy(strat)}
                  className={missedBlockStrategy === strat ? 'btn btn-primary' : 'btn btn-secondary'}
                  style={{ fontSize: '13px' }}
                >
                  {strat === 'PROMPT' ? 'Ask Before Rescheduling' : 'Auto-Push to Next Slot'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Quiet Hours & Notification Channels */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <Bell size={18} color="var(--accent-terracotta)" />
            <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Quiet Hours & Notification Channels</h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
                Quiet Hours Start (Local)
              </label>
              <input
                type="time"
                value={quietStart}
                onChange={(e) => setQuietStart(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
                Quiet Hours End (Local)
              </label>
              <input
                type="time"
                value={quietEnd}
                onChange={(e) => setQuietEnd(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '13px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={notifWebPush} onChange={(e) => setNotifWebPush(e.target.checked)} />
              <span>In-App & Web Push</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={notifEmail} onChange={(e) => setNotifEmail(e.target.checked)} />
              <span>Email Digest (Ready when SMTP configured)</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={notifTelegram} onChange={(e) => setNotifTelegram(e.target.checked)} />
              <span>Telegram Bot (Ready when Bot Token configured)</span>
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <button type="button" onClick={handleExport} disabled={exporting} className="btn btn-secondary">
            <Download size={16} />
            <span>{exporting ? 'Exporting Archive...' : 'Export Full JSON Data Archive'}</span>
          </button>

          <button type="submit" disabled={saving} className="btn btn-primary" style={{ padding: '10px 24px' }}>
            <Save size={16} />
            <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
          </button>
        </div>
      </form>

      {/* Password Rotation */}
      <form onSubmit={handleChangePassword} className="card" style={{ marginTop: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          <Lock size={18} color="var(--accent-terracotta)" />
          <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Account Security &amp; Password</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '12px', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px' }}>
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px' }}>
              New Password (min 6 chars)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
            />
          </div>
          <button type="submit" className="btn btn-secondary">Update Password</button>
        </div>
      </form>

      {/* GDPR Danger Zone */}
      <form
        onSubmit={handleDeleteAccount}
        className="card"
        style={{ marginTop: '24px', borderColor: 'var(--state-decay)', backgroundColor: 'var(--state-decay-bg)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          <Trash2 size={18} color="var(--state-decay)" />
          <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#7F1D1D' }}>Danger Zone — GDPR Account Deletion</h2>
        </div>
        <p style={{ fontSize: '13px', color: '#991B1B', marginBottom: '12px' }}>
          Permanently erases your user profile, subjects, Concept Lab notes, spaced revisions, exams, contests, and projects.
        </p>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="password"
            required
            placeholder="Confirm password to permanently delete..."
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            style={{ flex: 1, minWidth: '220px', padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--state-decay)', backgroundColor: '#FFFFFF' }}
          />
          <button
            type="submit"
            className="btn"
            style={{ backgroundColor: 'var(--state-decay)', color: '#FFFFFF' }}
          >
            Delete Account Permanently
          </button>
        </div>
      </form>
    </div>
  );
};

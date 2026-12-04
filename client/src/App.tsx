import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider } from './context/AuthContext.js';
import { useAuth } from './context/authContextStore.js';
import { Sidebar } from './components/Sidebar.js';
import { CommandPalette } from './components/CommandPalette.js';
import { AuthPage } from './pages/AuthPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { ConceptLabPage } from './pages/ConceptLabPage.js';
import { RevisionsPage } from './pages/RevisionsPage.js';
import { TimetablePage } from './pages/TimetablePage.js';
import { MistakeVaultPage } from './pages/MistakeVaultPage.js';
import { AnalyticsPage } from './pages/AnalyticsPage.js';
import { ExamsPage } from './pages/ExamsPage.js';
import { ContestsPage } from './pages/ContestsPage.js';
import { ProjectsPage } from './pages/ProjectsPage.js';
import { SettingsPage } from './pages/SettingsPage.js';
import { StudyTimerModal } from './components/StudyTimerModal.js';
import { QuizModal } from './components/QuizModal.js';
import { RevisionModal } from './components/RevisionModal.js';
import type { IRevisionSchedule } from './api/types.js';

function AuthenticatedWorkspace() {
  const { user, loading } = useAuth();

  // Modal & Global Focus State
  const [activeTimer, setActiveTimer] = useState<{
    topicId: string;
    topicName: string;
    timetableBlockId?: string;
  } | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<{ topicId: string; topicName: string } | null>(null);
  const [activeRevision, setActiveRevision] = useState<IRevisionSchedule | null>(null);
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false);
  const [refreshKey, setRefreshKey] = useState<number>(0);

  // Global Cmd/Ctrl + K Shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-canvas)' }}>
        <Loader2 className="animate-spin" size={32} color="var(--accent-terracotta)" />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const handleStartSession = (topicId: string, topicName: string, timetableBlockId?: string) => {
    setActiveTimer({ topicId, topicName, timetableBlockId });
  };

  const handleFinishSession = (result: { promptQuiz: boolean; topicId: string }) => {
    const finishedTopicName = activeTimer?.topicName || 'Topic';
    setActiveTimer(null);
    setRefreshKey((k) => k + 1);
    if (result.promptQuiz) {
      setActiveQuiz({ topicId: result.topicId, topicName: finishedTopicName });
    }
  };

  const handleOpenRevision = (revision: IRevisionSchedule) => {
    setActiveRevision(revision);
  };

  return (
    <BrowserRouter>
      <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--bg-canvas)' }}>
        {/* Left Editorial Navigation Sidebar */}
        <Sidebar
          activeSession={
            activeTimer ? { topicName: activeTimer.topicName, elapsedMinutes: 1 } : null
          }
          onOpenCommandPalette={() => setPaletteOpen(true)}
        />

        {/* Main Content Viewport */}
        <main style={{ flex: 1, minWidth: 0, overflowX: 'hidden' }}>
          <Routes>
            <Route
              path="/"
              element={
                <DashboardPage
                  onStartSession={handleStartSession}
                  onOpenRevision={handleOpenRevision}
                  refreshKey={refreshKey}
                />
              }
            />
            <Route
              path="/topics"
              element={
                <ConceptLabPage
                  onStartSession={handleStartSession}
                  onLaunchQuiz={(id, name) => setActiveQuiz({ topicId: id, topicName: name })}
                  refreshKey={refreshKey}
                />
              }
            />
            <Route
              path="/revisions"
              element={<RevisionsPage onOpenRevision={handleOpenRevision} refreshKey={refreshKey} />}
            />
            <Route
              path="/timetable"
              element={<TimetablePage onStartSession={handleStartSession} refreshKey={refreshKey} />}
            />
            <Route path="/mistakes" element={<MistakeVaultPage />} />
            <Route path="/exams" element={<ExamsPage />} />
            <Route path="/contests" element={<ContestsPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {/* Cmd+K Command Palette */}
        <CommandPalette
          isOpen={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onStartSession={handleStartSession}
        />

        {/* Global Modals */}
        {activeTimer && (
          <StudyTimerModal
            topicId={activeTimer.topicId}
            topicName={activeTimer.topicName}
            timetableBlockId={activeTimer.timetableBlockId}
            onClose={() => setActiveTimer(null)}
            onFinish={handleFinishSession}
          />
        )}

        {activeQuiz && (
          <QuizModal
            topicId={activeQuiz.topicId}
            topicName={activeQuiz.topicName}
            onClose={() => setActiveQuiz(null)}
            onCompleted={() => setRefreshKey((k) => k + 1)}
          />
        )}

        {activeRevision && (
          <RevisionModal
            revision={activeRevision}
            onClose={() => setActiveRevision(null)}
            onCompleted={() => setRefreshKey((k) => k + 1)}
          />
        )}
      </div>
    </BrowserRouter>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AuthenticatedWorkspace />
    </AuthProvider>
  );
}

export default App;

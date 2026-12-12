import React, { Suspense, lazy, useState } from 'react';
import { ExamRoom } from './components/ExamRoom';
import { NetworkStatusBanner } from './components/NetworkStatusBanner';
import { StudentPortal } from './components/StudentPortal';
import { CbtProvider, useCbt } from './context/CbtContext';
import { getBackgroundWrapperStyle } from './lib/themePalettes';
import { ExamSession, Student, Subject } from './types/cbt';

const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);

type AppRoute = 'student' | 'exam' | 'admin';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Terjadi kesalahan tampilan.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#EBEEF2] p-6">
          <div className="max-w-md w-full neu-card p-6 space-y-3">
            <div className="text-sm font-bold text-slate-800">
              Gagal Memuat Antarmuka
            </div>
            <p className="text-xs text-rose-700 font-mono">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold cbt-btn-primary rounded-full"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const CbtShell: React.FC = () => {
  const { state, isOnline, isSyncing, syncError, refreshFromCloud } = useCbt();
  const [route, setRoute] = useState<AppRoute>('student');
  const [adminDatabaseRequestKey, setAdminDatabaseRequestKey] = useState(0);
  const [activeExam, setActiveExam] = useState<{
    student: Student;
    subject: Subject;
    sessionId: string;
  } | null>(null);

  const handleOpenDatabaseTab = () => {
    setRoute('admin');
    setAdminDatabaseRequestKey((k) => k + 1);
  };

  if (route === 'exam' && activeExam) {
    return (
      <ExamRoom
        student={activeExam.student}
        subject={activeExam.subject}
        sessionId={activeExam.sessionId}
        onExitExam={() => {
          setActiveExam(null);
          setRoute('student');
        }}
      />
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col text-slate-700"
      style={getBackgroundWrapperStyle(state.schoolProfile)}
    >
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 neu-bar px-4 sm:px-8 py-3.5">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => setRoute('student')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-800 whitespace-nowrap shrink-0 text-left font-display"
          >
            CBT Sekolah Anti-Curang
          </button>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav className="flex items-center gap-6 text-xs sm:text-sm font-medium">
            <button
              type="button"
              onClick={() => setRoute('student')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                route === 'student'
                  ? 'cbt-nav-active font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Portal Siswa
            </button>
            <button
              type="button"
              onClick={() => setRoute('admin')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                route === 'admin'
                  ? 'cbt-nav-active font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Admin Proktor
            </button>
          </nav>

          {/* Zone 3: Real-time Network & Sync Status */}
          <div className="hidden md:flex items-center shrink-0">
            <NetworkStatusBanner
              isOnline={isOnline}
              pendingCount={state.syncQueue.length}
              isSyncing={isSyncing}
              syncError={syncError}
              hasSupabase={Boolean(
                state.supabaseConfig.url && state.supabaseConfig.anonKey
              )}
              onSyncNow={refreshFromCloud}
              onOpenDatabase={handleOpenDatabaseTab}
            />
          </div>
        </div>
      </header>

      {/* Mobile Compact Network Indicator */}
      <div className="md:hidden neu-bar px-4 py-2 flex items-center justify-between gap-2">
        <NetworkStatusBanner
          isOnline={isOnline}
          pendingCount={state.syncQueue.length}
          isSyncing={isSyncing}
          syncError={syncError}
          hasSupabase={Boolean(
            state.supabaseConfig.url && state.supabaseConfig.anonKey
          )}
          onSyncNow={refreshFromCloud}
          onOpenDatabase={handleOpenDatabaseTab}
          compact
        />
        {!state.supabaseConfig.url.trim() || !state.supabaseConfig.anonKey.trim() ? (
          <button
            type="button"
            onClick={handleOpenDatabaseTab}
            className="text-xs font-semibold text-amber-800 underline"
          >
            Belum Terhubung Cloud
          </button>
        ) : syncError ? (
          <button
            type="button"
            onClick={handleOpenDatabaseTab}
            className="text-xs font-semibold text-amber-800 underline tabular-nums"
          >
            {state.syncQueue.length > 0
              ? `${state.syncQueue.length} tertahan · Cek Database`
              : 'Kendala Cloud · Cek Database'}
          </button>
        ) : (
          <span className="text-xs text-slate-500 tabular-nums">
            {state.syncQueue.length > 0
              ? `${state.syncQueue.length} antrean lokal`
              : 'Tersinkron Cloud'}
          </span>
        )}
      </div>

      <main className="flex-1">
        {route === 'student' && (
          <StudentPortal
            onEnterExam={(student: Student, subject: Subject, session: ExamSession) => {
              setActiveExam({ student, subject, sessionId: session.id });
              setRoute('exam');
            }}
          />
        )}
        {route === 'admin' && (
          <Suspense
            fallback={
              <div className="max-w-4xl mx-auto p-10 text-center text-xs text-slate-500">
                Memuat Panel Admin Proktor...
              </div>
            }
          >
            <AdminDashboard databaseRequestKey={adminDatabaseRequestKey} />
          </Suspense>
        )}
      </main>

      <footer className="neu-footer px-4 sm:px-8 py-4">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            {state.schoolProfile.schoolName} · Tahun Ajaran{' '}
            {state.schoolProfile.academicYear}
          </span>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <CbtProvider>
        <CbtShell />
      </CbtProvider>
    </AppErrorBoundary>
  );
}

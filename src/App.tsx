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
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="text-sm font-bold text-slate-900">
              Gagal Memuat Antarmuka
            </div>
            <p className="text-xs text-rose-700 font-mono">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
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
  const { state, isOnline, isSyncing, triggerSyncNow } = useCbt();
  const [route, setRoute] = useState<AppRoute>('student');
  const [activeExam, setActiveExam] = useState<{
    student: Student;
    subject: Subject;
    sessionId: string;
  } | null>(null);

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
      className="min-h-screen flex flex-col text-slate-900"
      style={getBackgroundWrapperStyle(state.schoolProfile)}
    >
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-8 py-3.5">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => setRoute('student')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left font-display"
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
                  : 'border-transparent text-slate-600 hover:text-slate-900'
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
                  : 'border-transparent text-slate-600 hover:text-slate-900'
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
              hasSupabase={Boolean(
                state.supabaseConfig.url && state.supabaseConfig.anonKey
              )}
              onSyncNow={triggerSyncNow}
            />
          </div>
        </div>
      </header>

      {/* Mobile Compact Network Indicator */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between">
        <NetworkStatusBanner
          isOnline={isOnline}
          pendingCount={state.syncQueue.length}
          isSyncing={isSyncing}
          hasSupabase={Boolean(
            state.supabaseConfig.url && state.supabaseConfig.anonKey
          )}
          onSyncNow={triggerSyncNow}
          compact
        />
        <span className="text-xs text-slate-500 tabular-nums">
          {state.syncQueue.length} antrean lokal
        </span>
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
            <AdminDashboard />
          </Suspense>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white/95 backdrop-blur-sm px-4 sm:px-8 py-4">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            {state.schoolProfile.schoolName} · Tahun Ajaran{' '}
            {state.schoolProfile.academicYear}
          </span>

          <span>Local-First (IndexedDB) & Supabase Cloud</span>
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

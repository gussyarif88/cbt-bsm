import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Expand,
  HardDrive,
  ImageOff,
  Lock,
  Maximize2,
  ShieldAlert,
  ZoomIn,
  X,
} from 'lucide-react';
import { useCbt } from '../context/CbtContext';
import { ExamSession, OptionKey, Student, Subject } from '../types/cbt';
import { MathContent } from './MathContent';
import { NetworkStatusBanner } from './NetworkStatusBanner';

interface ExamRoomProps {
  student: Student;
  subject: Subject;
  sessionId: string;
  onExitExam: () => void;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export const ExamRoom: React.FC<ExamRoomProps> = ({
  student,
  subject,
  sessionId,
  onExitExam,
}) => {
  const {
    state,
    isOnline,
    isSyncing,
    triggerSyncNow,
    saveAnswerLocalFirst,
    toggleDoubtfulLocalFirst,
    recordViolationLocalFirst,
    submitExamSession,
  } = useCbt();

  const session: ExamSession | undefined = useMemo(
    () => state.sessions.find((s) => s.id === sessionId),
    [state.sessions, sessionId]
  );

  const questions = useMemo(
    () =>
      state.questions
        .filter((q) => q.subjectId === subject.id)
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [state.questions, subject.id]
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [fontScale, setFontScale] = useState<'sm' | 'base' | 'lg' | 'xl'>('base');
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [securityToast, setSecurityToast] = useState<string | null>(null);
  const [violationModal, setViolationModal] = useState<{
    count: number;
    reason: string;
  } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [imageErrorMap, setImageErrorMap] = useState<Record<string, boolean>>({});
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [localSavedTick, setLocalSavedTick] = useState<number>(0);

  // Timer calculation anchored to startedAt
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (!session) return subject.durationMinutes * 60;
    const endMs =
      new Date(session.startedAt).getTime() + subject.durationMinutes * 60 * 1000;
    return Math.max(0, Math.floor((endMs - Date.now()) / 1000));
  });

  const awayStartRef = useRef<number | null>(null);
  const violationInProgressRef = useRef(false);

  const isActiveExam = session?.status === 'in_progress';

  // Countdown tick + auto-submit on timeout
  useEffect(() => {
    if (!session || !isActiveExam) return;
    const endMs =
      new Date(session.startedAt).getTime() + subject.durationMinutes * 60 * 1000;

    const tick = () => {
      const left = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left <= 0) {
        submitExamSession(session.id, 'timeout');
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [session, isActiveExam, subject.durationMinutes, submitExamSession]);

  // Helper to show brief security toast
  const showSecurityNotice = useCallback((msg: string) => {
    setSecurityToast(msg);
    window.setTimeout(() => {
      setSecurityToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const triggerViolation = useCallback(
    (reason: string, awaySeconds?: number) => {
      if (!session || session.status !== 'in_progress' || violationInProgressRef.current) {
        return;
      }
      violationInProgressRef.current = true;
      const updated = recordViolationLocalFirst(session.id, reason, awaySeconds);
      if (updated) {
        if (updated.status === 'locked') {
          if (document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
          }
        } else {
          setViolationModal({
            count: updated.violations.length,
            reason,
          });
        }
      }
      window.setTimeout(() => {
        violationInProgressRef.current = false;
      }, 800);
    },
    [session, recordViolationLocalFirst]
  );

  // Fullscreen monitoring
  useEffect(() => {
    const handleFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Anti-Cheating: Detect leaving tab / browser (> 5 seconds)
  useEffect(() => {
    if (!isActiveExam) return;

    const startAwayTimer = () => {
      if (awayStartRef.current === null) {
        awayStartRef.current = Date.now();
      }
    };

    const evaluateReturn = (sourceLabel: string) => {
      if (awayStartRef.current !== null) {
        const awaySec = Math.round((Date.now() - awayStartRef.current) / 1000);
        awayStartRef.current = null;
        if (awaySec > 5) {
          triggerViolation(
            `${sourceLabel} selama ${awaySec} detik (> 5 detik)`,
            awaySec
          );
        } else if (awaySec >= 1) {
          showSecurityNotice(
            `Peringatan: Jangan meninggalkan layar ujian! (${awaySec} detik terdeteksi, batas toleransi 5 detik)`
          );
        }
      }
    };

    // Interval guard: if user stays away > 5s continuously even before returning, record immediately at 6s
    const awayChecker = window.setInterval(() => {
      if (awayStartRef.current !== null) {
        const elapsed = Math.floor((Date.now() - awayStartRef.current) / 1000);
        if (elapsed > 5) {
          awayStartRef.current = null;
          triggerViolation(
            `Meninggalkan tab/jendela ujian melebihi 5 detik (${elapsed} dtk)`,
            elapsed
          );
        }
      }
    }, 1000);

    const onVisibilityChange = () => {
      if (document.hidden) {
        startAwayTimer();
      } else {
        evaluateReturn('Berpindah tab/aplikasi');
      }
    };

    const onBlur = () => {
      startAwayTimer();
    };

    const onFocus = () => {
      evaluateReturn('Keluar dari fokus jendela ujian');
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(awayChecker);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [isActiveExam, triggerViolation, showSecurityNotice]);

  // Anti-Cheating: Disable right-click, copy/paste, inspect element, Alt+Tab / shortcut keys
  useEffect(() => {
    if (!isActiveExam) return;

    const blockContext = (e: MouseEvent) => {
      e.preventDefault();
      showSecurityNotice('Klik kanan dinonaktifkan selama ujian berlangsung.');
    };

    const blockCopyPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      showSecurityNotice('Salin dan tempel (Copy/Paste) diblokir oleh sistem anti-curang.');
    };

    const blockKeys = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      if (
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
        (ctrlOrMeta && (key === 'c' || key === 'v' || key === 'x' || key === 'u' || key === 'a' || key === 's' || key === 'p'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        showSecurityNotice(
          'Shortcut keyboard (Copy, Paste, Print, Inspect Element) dinonaktifkan.'
        );
      }

      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        showSecurityNotice('Pergantian aplikasi (Alt+Tab) terdeteksi dan dilarang!');
      }
    };

    document.addEventListener('contextmenu', blockContext);
    document.addEventListener('copy', blockCopyPaste);
    document.addEventListener('cut', blockCopyPaste);
    document.addEventListener('paste', blockCopyPaste);
    window.addEventListener('keydown', blockKeys, true);

    return () => {
      document.removeEventListener('contextmenu', blockContext);
      document.removeEventListener('copy', blockCopyPaste);
      document.removeEventListener('cut', blockCopyPaste);
      document.removeEventListener('paste', blockCopyPaste);
      window.removeEventListener('keydown', blockKeys, true);
    };
  }, [isActiveExam, showSecurityNotice]);

  const requestEnterFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch {
      showSecurityNotice('Browser memblokir layar penuh otomatis. Tekan F11 atau izinkan Fullscreen.');
    }
  };

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
          <div className="text-base font-semibold text-slate-900">
            Sesi Ujian Tidak Ditemukan
          </div>
          <p className="text-xs text-slate-500">
            Sesi ujian mungkin telah direset oleh Proktor.
          </p>
          <button
            type="button"
            onClick={onExitExam}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
          >
            Kembali ke Portal Siswa
          </button>
        </div>
      </div>
    );
  }

  // Completed / Auto-Submitted / Locked Screen
  if (session.status === 'submitted' || session.status === 'locked') {
    const isLocked = session.status === 'locked';
    const passed = session.percentage >= state.schoolProfile.kkm;
    const answeredCount = Object.keys(session.answers).length;

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-xl w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4 pb-5 border-b border-slate-100">
            <div
              className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                isLocked ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              {isLocked ? <Lock className="w-6 h-6" /> : <CheckCircle2 className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {isLocked
                  ? 'Ujian Dihentikan Otomatis (Auto-Submit)'
                  : session.submittedReason === 'timeout'
                    ? 'Waktu Ujian Habis — Jawaban Terkirim'
                    : 'Ujian Selesai & Jawaban Terkumpul'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {isLocked
                  ? 'Sistem mendeteksi 3 kali pelanggaran protokol anti-curang. Jawaban terakhir telah dikunci dan dikirim.'
                  : 'Seluruh jawaban Anda telah tersimpan di penyimpanan lokal dan dijadwalkan sinkronisasi ke Cloud.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-2">
            <div>
              <div className="text-xs text-slate-500">Peserta</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                {student.fullName}
              </div>
              <div className="text-xs font-mono text-slate-500">
                {student.participantNumber}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Terjawab</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {answeredCount}/{questions.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Pelanggaran</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  session.violations.length > 0 ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {session.violations.length}/3
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Nilai Akhir</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  passed ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {session.percentage.toFixed(1)}
              </div>
              <div className="text-xs text-slate-500">
                {passed ? `Lulus KKM (${state.schoolProfile.kkm})` : `Di bawah KKM (${state.schoolProfile.kkm})`}
              </div>
            </div>
          </div>

          {session.violations.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                Catatan Pelanggaran Terdeteksi
              </div>
              <ul className="space-y-1 text-xs text-slate-600">
                {session.violations.map((v, i) => (
                  <li key={v.id} className="flex items-center justify-between gap-2">
                    <span>
                      {i + 1}. {v.reason}
                    </span>
                    <span className="font-mono text-slate-400 shrink-0">
                      {new Date(v.timestamp).toLocaleTimeString('id-ID')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <NetworkStatusBanner
              isOnline={isOnline}
              pendingCount={state.syncQueue.length}
              isSyncing={isSyncing}
              hasSupabase={Boolean(state.supabaseConfig.url && state.supabaseConfig.anonKey)}
              onSyncNow={triggerSyncNow}
              compact
            />
            <button
              type="button"
              onClick={onExitExam}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              Kembali ke Portal Siswa
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const currentAnswer = currentQuestion ? session.answers[currentQuestion.id] : undefined;
  const isDoubtful = currentQuestion
    ? session.doubtfulQuestionIds.includes(currentQuestion.id)
    : false;
  const answeredCount = Object.keys(session.answers).length;

  const fontClass =
    fontScale === 'sm'
      ? 'text-sm'
      : fontScale === 'lg'
        ? 'text-lg'
        : fontScale === 'xl'
          ? 'text-xl'
          : 'text-base';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col exam-protected">
      {/* Top Exam Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">
              {subject.name}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700 truncate">{student.fullName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{student.participantNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{student.className}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            {/* Network Status */}
            <div className="hidden md:block">
              <NetworkStatusBanner
                isOnline={isOnline}
                pendingCount={state.syncQueue.length}
                isSyncing={isSyncing}
                hasSupabase={Boolean(state.supabaseConfig.url && state.supabaseConfig.anonKey)}
                onSyncNow={triggerSyncNow}
                compact
              />
            </div>

            {/* Font Size Accessibility */}
            <div
              className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg"
              aria-label="Penyesuaian ukuran teks soal"
            >
              {(
                [
                  { id: 'sm', label: 'A-' },
                  { id: 'base', label: 'A' },
                  { id: 'lg', label: 'A+' },
                  { id: 'xl', label: 'A++' },
                ] as const
              ).map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => setFontScale(sz.id)}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors ${
                    fontScale === sz.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>

            {/* Violation Counter */}
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums whitespace-nowrap ${
                session.violations.length > 0 ? 'text-rose-700' : 'text-slate-600'
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Pelanggaran: {session.violations.length}/3</span>
            </div>

            {/* Countdown Timer */}
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                remainingSeconds <= 300
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-slate-900 border-slate-900 text-white'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatCountdown(remainingSeconds)}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Split Exam Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Canvas */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between min-h-[520px]">
          {currentQuestion ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    Soal No. {currentIdx + 1}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">dari {questions.length} soal</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Bobot {currentQuestion.weight} poin</span>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700">
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>
                    {localSavedTick > 0
                      ? 'Jawaban tersimpan di lokal'
                      : 'Penyimpanan Local-First aktif'}
                  </span>
                </div>
              </div>

              {/* Question Prompt with KaTeX */}
              <div className={`mt-6 text-slate-900 ${fontClass}`}>
                <MathContent text={currentQuestion.prompt} />
              </div>

              {/* Optional Question Image */}
              {currentQuestion.imageUrl && (
                <div className="mt-5">
                  {imageErrorMap[currentQuestion.id] ? (
                    <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-3 text-xs text-slate-500">
                      <ImageOff className="w-5 h-5 text-slate-400 shrink-0" />
                      <span>
                        Gambar soal gagal dimuat. Periksa URL gambar atau koneksi lokal.
                      </span>
                    </div>
                  ) : (
                    <div className="relative inline-block border border-slate-200 rounded-lg overflow-hidden bg-white">
                      <img
                        src={currentQuestion.imageUrl}
                        alt={`Ilustrasi Soal Nomor ${currentIdx + 1}`}
                        referrerPolicy="no-referrer"
                        className="max-h-72 w-auto object-contain"
                        onError={() =>
                          setImageErrorMap((prev) => ({
                            ...prev,
                            [currentQuestion.id]: true,
                          }))
                        }
                      />
                      <button
                        type="button"
                        onClick={() => setZoomImageUrl(currentQuestion.imageUrl ?? null)}
                        className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-900/80 text-white rounded-md hover:bg-slate-900 transition-colors"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>Perbesar</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Answer Options A - E */}
              <div className="mt-7 space-y-2.5">
                {OPTION_KEYS.map((key) => {
                  const optionText = currentQuestion.options[key];
                  if (!optionText || !optionText.trim()) return null;
                  const selected = currentAnswer === key;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        saveAnswerLocalFirst(session.id, currentQuestion.id, key);
                        setLocalSavedTick((t) => t + 1);
                      }}
                      className={`w-full text-left p-4 rounded-lg border transition-colors flex items-start gap-3.5 ${
                        selected
                          ? 'cbt-soft-active'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold font-mono shrink-0 transition-colors ${
                          selected
                            ? 'cbt-btn-primary'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {key}
                      </span>
                      <div className={`flex-1 text-slate-800 pt-0.5 ${fontClass}`}>
                        <MathContent text={optionText} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-center py-16 text-sm text-slate-500">
              Tidak ada soal tersedia untuk mata pelajaran ini.
            </div>
          )}

          {/* Question Bottom Action Bar */}
          <div className="mt-8 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Sebelumnya</span>
            </button>

            {currentQuestion && (
              <button
                type="button"
                onClick={() => toggleDoubtfulLocalFirst(session.id, currentQuestion.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors ${
                  isDoubtful
                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{isDoubtful ? 'Batalkan Ragu-ragu' : 'Ragu-ragu'}</span>
              </button>
            )}

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold cbt-btn-primary rounded-lg transition-colors"
              >
                <span>Selanjutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Selesai & Kumpulkan</span>
              </button>
            )}
          </div>
        </section>

        {/* Right Deck: Grid Daftar Nomor Soal & Ringkasan */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Daftar Nomor Soal
            </h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {answeredCount}/{questions.length} Terjawab
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, index) => {
              const ans = session.answers[q.id];
              const doubtful = session.doubtfulQuestionIds.includes(q.id);
              const isCurrent = index === currentIdx;

              let btnStyle = 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400';
              if (doubtful) {
                btnStyle = 'bg-amber-50 border-amber-400 text-amber-900';
              } else if (ans) {
                btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-900';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(index)}
                  className={`relative h-10 rounded-lg border font-mono text-xs font-semibold tabular-nums transition-all flex items-center justify-center ${btnStyle} ${
                    isCurrent ? 'ring-2 ring-blue-700 ring-offset-1' : ''
                  }`}
                >
                  <span>{index + 1}</span>
                  {ans && (
                    <span className="ml-0.5 text-[10px] font-bold opacity-80">
                      {ans}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-emerald-50 border border-emerald-500 shrink-0" />
              <span>Sudah Dijawab</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-amber-50 border border-amber-400 shrink-0" />
              <span>Ragu-ragu</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-slate-50 border border-slate-200 shrink-0" />
              <span>Belum Dijawab</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-white border-2 border-blue-700 shrink-0" />
              <span>Soal Aktif</span>
            </div>
          </div>

          {!isFullscreen && (
            <button
              type="button"
              onClick={requestEnterFullscreen}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Aktifkan Mode Layar Penuh</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Selesai & Kumpulkan Ujian
          </button>
        </aside>
      </main>

      {/* Security Toast */}
      {securityToast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium flex items-center gap-2 max-w-md">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{securityToast}</span>
        </div>
      )}

      {/* Fullscreen Reminder Bar if user exited fullscreen */}
      {!isFullscreen && (
        <div className="fixed bottom-4 right-4 z-40">
          <button
            type="button"
            onClick={requestEnterFullscreen}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-amber-600 text-white rounded-lg shadow-lg hover:bg-amber-700"
          >
            <Expand className="w-3.5 h-3.5" />
            <span>Wajib Layar Penuh</span>
          </button>
        </div>
      )}

      {/* Violation Warning Modal (Violation 1 & 2) */}
      {violationModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full bg-white border border-rose-200 rounded-xl p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-rose-900">
                  Peringatan Pelanggaran ({violationModal.count} / 3)
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {violationModal.reason}
                </p>
              </div>
            </div>
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {violationModal.count === 2
                ? 'PERHATIAN TERAKHIR: Satu kali pelanggaran lagi akan menghentikan ujian Anda secara otomatis (Auto-Submit) dan mengunci akun!'
                : 'Tetap berada pada layar penuh ujian. Mencapai 3 kali pelanggaran akan menyebabkan Auto-Submit otomatis.'}
            </div>
            <button
              type="button"
              onClick={() => {
                setViolationModal(null);
                void requestEnterFullscreen();
              }}
              className="w-full py-2.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors"
            >
              Saya Mengerti, Lanjutkan Ujian (Layar Penuh)
            </button>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmSubmitOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Konfirmasi Pengumpulan Ujian
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Anda telah menjawab <strong className="font-mono">{answeredCount}</strong> dari{' '}
              <strong className="font-mono">{questions.length}</strong> soal
              {session.doubtfulQuestionIds.length > 0
                ? ` (${session.doubtfulQuestionIds.length} masih ditandai ragu-ragu)`
                : ''}
              . Setelah dikumpulkan, jawaban tidak dapat diubah kembali.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                onClick={() => {
                  submitExamSession(session.id, 'manual');
                  setConfirmSubmitOpen(false);
                  if (document.fullscreenElement) {
                    void document.exitFullscreen().catch(() => {});
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
              >
                Ya, Kumpulkan Jawaban
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {zoomImageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setZoomImageUrl(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] bg-white rounded-xl p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomImageUrl(null)}
              className="absolute top-3 right-3 p-1.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800"
              aria-label="Tutup gambar"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={zoomImageUrl}
              alt="Perbesaran gambar soal"
              referrerPolicy="no-referrer"
              className="max-h-[82vh] w-auto object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
};

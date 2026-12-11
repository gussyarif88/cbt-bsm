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
import {
  countAnsweredQuestions,
  getSessionEssayStatus,
  isEssayQuestion,
  isQuestionAnswered,
} from '../lib/scoring';
import { ExamSession, OptionKey, Student, Subject } from '../types/cbt';
import { MathContent } from './MathContent';
import { NetworkStatusBanner } from './NetworkStatusBanner';
import { NeuProgressRing } from './NeuControls';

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
    syncError,
    triggerSyncNow,
    saveAnswerLocalFirst,
    saveEssayAnswerLocalFirst,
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

  useEffect(() => {
    if (questions.length > 0 && currentIdx >= questions.length) {
      setCurrentIdx(questions.length - 1);
    }
  }, [questions.length, currentIdx]);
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
      const isEditingEssay =
        e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;

      if (
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
        (ctrlOrMeta &&
          (key === 'c' ||
            key === 'v' ||
            key === 'x' ||
            key === 'u' ||
            key === 's' ||
            key === 'p' ||
            (key === 'a' && !isEditingEssay)))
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
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#EBEEF2]">
        <div className="max-w-md w-full neu-card p-6 text-center space-y-4">
          <div className="text-base font-semibold text-slate-800">
            Sesi Ujian Tidak Ditemukan
          </div>
          <p className="text-xs text-slate-500">
            Sesi ujian mungkin telah direset oleh Proktor.
          </p>
          <button
            type="button"
            onClick={onExitExam}
            className="px-5 py-2.5 text-xs font-semibold cbt-btn-primary rounded-full"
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
    const essayStatus = getSessionEssayStatus(session, questions);
    const passed = session.percentage >= state.schoolProfile.kkm;
    const answeredCount = countAnsweredQuestions(session, questions);
    const essayQuestions = questions.filter(isEssayQuestion);

    return (
      <div className="min-h-screen bg-[#EBEEF2] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-xl w-full neu-card p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4 pb-5 border-b neu-divider">
            <div
              className={`neu-icon-tile w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                isLocked ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {isLocked ? <Lock className="w-6 h-6" /> : <CheckCircle2 className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">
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
              <div className="text-sm font-semibold text-slate-800 mt-0.5 truncate">
                {student.fullName}
              </div>
              <div className="text-xs font-mono text-slate-500">
                {student.participantNumber}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Terjawab</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-800 mt-0.5">
                {answeredCount}/{questions.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Pelanggaran</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  session.violations.length > 0 ? 'text-rose-700' : 'text-slate-800'
                }`}
              >
                {session.violations.length}/3
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">
                {essayStatus.needsManualGrading ? 'Skor PG Sementara' : 'Nilai Akhir'}
              </div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  essayStatus.needsManualGrading
                    ? 'text-amber-700'
                    : passed
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                }`}
              >
                {essayStatus.needsManualGrading
                  ? `${essayStatus.pgScore}/${essayStatus.pgMaxScore}`
                  : session.percentage.toFixed(1)}
              </div>
              <div className="text-xs text-slate-500">
                {essayStatus.needsManualGrading
                  ? 'Menunggu koreksi essay'
                  : passed
                    ? `Lulus KKM (${state.schoolProfile.kkm})`
                    : `Di bawah KKM (${state.schoolProfile.kkm})`}
              </div>
            </div>
          </div>

          {essayStatus.hasEssay && (
            <div className="neu-inset rounded-xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-700">
                  Status Penilaian Soal Essay
                </span>
                <span
                  className={`font-semibold tabular-nums ${
                    essayStatus.needsManualGrading ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {essayStatus.needsManualGrading
                    ? `Menunggu Koreksi Guru (${essayStatus.gradedEssay}/${essayStatus.totalEssay})`
                    : `Selesai Dinilai (${essayStatus.essayScore}/${essayStatus.essayMaxScore} poin)`}
                </span>
              </div>
              {essayStatus.allEssayGraded && (
                <div className="space-y-1.5 pt-2 border-t neu-divider">
                  {essayQuestions.map((eq, idx) => {
                    const given = session.essayScores?.[eq.id] ?? 0;
                    const note = session.essayFeedback?.[eq.id];
                    return (
                      <div key={eq.id} className="text-xs text-slate-600">
                        <div className="flex items-center justify-between gap-2 font-medium">
                          <span>Essay #{idx + 1}</span>
                          <span className="font-mono font-bold text-slate-800">
                            {given}/{eq.weight} poin
                          </span>
                        </div>
                        {note && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Catatan guru: {note}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {session.violations.length > 0 && (
            <div className="neu-inset rounded-xl p-4 space-y-2">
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

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t neu-divider">
            <NetworkStatusBanner
              isOnline={isOnline}
              pendingCount={state.syncQueue.length}
              isSyncing={isSyncing}
              syncError={syncError}
              hasSupabase={Boolean(state.supabaseConfig.url && state.supabaseConfig.anonKey)}
              onSyncNow={triggerSyncNow}
              compact
            />
            <button
              type="button"
              onClick={onExitExam}
              className="px-5 py-2.5 text-xs font-semibold cbt-btn-primary rounded-full"
            >
              Kembali ke Portal Siswa
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const validOptionKeys = currentQuestion
    ? OPTION_KEYS.filter((k) => Boolean(currentQuestion.options?.[k]?.trim()))
    : [];
  const currentIsEssay = currentQuestion
    ? isEssayQuestion(currentQuestion) || validOptionKeys.length === 0
    : false;
  const currentAnswer = currentQuestion ? session.answers[currentQuestion.id] : undefined;
  const currentEssayAnswer = currentQuestion
    ? (session.essayAnswers?.[currentQuestion.id] ?? '')
    : '';
  const isDoubtful = currentQuestion
    ? session.doubtfulQuestionIds.includes(currentQuestion.id)
    : false;
  const answeredCount = countAnsweredQuestions(session, questions);

  const fontClass =
    fontScale === 'sm'
      ? 'text-sm'
      : fontScale === 'lg'
        ? 'text-lg'
        : fontScale === 'xl'
          ? 'text-xl'
          : 'text-base';

  const completionPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#EBEEF2] flex flex-col exam-protected">
      {/* Top Exam Bar */}
      <header className="sticky top-0 z-30 neu-bar px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-800 truncate">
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

          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
            {/* Network Status */}
            <div className="hidden md:block">
              <NetworkStatusBanner
                isOnline={isOnline}
                pendingCount={state.syncQueue.length}
                isSyncing={isSyncing}
                syncError={syncError}
                hasSupabase={Boolean(state.supabaseConfig.url && state.supabaseConfig.anonKey)}
                onSyncNow={triggerSyncNow}
                compact
              />
            </div>

            {/* Font Size Accessibility */}
            <div
              className="inline-flex items-center gap-1 p-1 neu-inset rounded-xl"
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
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                    fontScale === sz.id
                      ? 'neu-pill-active'
                      : 'text-slate-500 hover:text-slate-800'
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
              <ShieldAlert className="w-4 h-4 shrink-0 cbt-text-primary" />
              <span>Pelanggaran: {session.violations.length}/3</span>
            </div>

            {/* Countdown Timer */}
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                remainingSeconds <= 300
                  ? 'neu-inset text-rose-700 ring-2 ring-rose-300'
                  : 'cbt-btn-primary'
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
        <section className="lg:col-span-8 neu-card p-6 sm:p-8 flex flex-col justify-between min-h-[520px]">
          {currentQuestion ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b neu-divider">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="text-sm font-bold text-slate-800 tabular-nums">
                    Soal No. {currentIdx + 1}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">dari {questions.length} soal</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Bobot {currentQuestion.weight} poin</span>
                  {currentIsEssay && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold cbt-text-primary">
                        Essay (Koreksi Guru)
                      </span>
                    </>
                  )}
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>
                    {localSavedTick > 0
                      ? 'Jawaban tersimpan di lokal'
                      : 'Penyimpanan Local-First aktif'}
                  </span>
                </div>
              </div>

              {/* Question Prompt with KaTeX */}
              <div className={`mt-6 text-slate-800 ${fontClass}`}>
                <MathContent text={currentQuestion.prompt} />
              </div>

              {/* Optional Question Image */}
              {currentQuestion.imageUrl && (
                <div className="mt-5">
                  {imageErrorMap[currentQuestion.id] ? (
                    <div className="p-6 neu-inset rounded-xl flex items-center gap-3 text-xs text-slate-500">
                      <ImageOff className="w-5 h-5 text-slate-400 shrink-0" />
                      <span>
                        Gambar soal gagal dimuat. Periksa URL gambar atau koneksi lokal.
                      </span>
                    </div>
                  ) : (
                    <div className="relative inline-block neu-card-sm p-2 overflow-hidden">
                      <img
                        src={currentQuestion.imageUrl}
                        alt={`Ilustrasi Soal Nomor ${currentIdx + 1}`}
                        referrerPolicy="no-referrer"
                        className="max-h-72 w-auto object-contain rounded-xl"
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
                        className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold neu-btn rounded-lg"
                      >
                        <ZoomIn className="w-3.5 h-3.5 cbt-text-primary" />
                        <span>Perbesar</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Answer Input: Essay Textarea OR Options A - E */}
              {currentIsEssay ? (
                <div className="mt-7 space-y-3 pt-4 border-t neu-divider">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                    <label
                      htmlFor={`essay-answer-${currentQuestion.id}`}
                      className="font-bold uppercase tracking-wide"
                    >
                      Kotak Jawaban Uraian / Essay Siswa
                    </label>
                    <span className="font-mono tabular-nums text-slate-500">
                      {currentEssayAnswer.trim()
                        ? `${currentEssayAnswer.trim().split(/\s+/).length} kata · `
                        : ''}
                      {currentEssayAnswer.length} karakter
                    </span>
                  </div>
                  <textarea
                    key={currentQuestion.id}
                    id={`essay-answer-${currentQuestion.id}`}
                    rows={7}
                    value={currentEssayAnswer}
                    spellCheck={false}
                    autoComplete="off"
                    onChange={(e) => {
                      saveEssayAnswerLocalFirst(
                        session.id,
                        currentQuestion.id,
                        e.target.value
                      );
                      setLocalSavedTick((t) => t + 1);
                    }}
                    placeholder="Ketik jawaban uraian Anda di kotak ini..."
                    className={`w-full min-h-[180px] px-4 py-3.5 text-slate-800 placeholder:text-slate-400 neu-inset rounded-2xl select-text leading-relaxed resize-y ${fontClass}`}
                  />
                  <p className="text-[11px] text-slate-500">
                    Jawaban uraian otomatis tersimpan di penyimpanan lokal setiap kali Anda mengetik dan akan dinilai manual oleh guru.
                  </p>
                </div>
              ) : (
                <div className="mt-7 space-y-3">
                  {validOptionKeys.map((key) => {
                    const optionText = currentQuestion.options?.[key] ?? '';
                    const selected = currentAnswer === key;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          saveAnswerLocalFirst(session.id, currentQuestion.id, key);
                          setLocalSavedTick((t) => t + 1);
                        }}
                        className={`w-full text-left p-4 rounded-2xl transition-all flex items-start gap-3.5 ${
                          selected ? 'cbt-soft-active' : 'neu-btn'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold font-mono shrink-0 transition-all ${
                            selected
                              ? 'cbt-btn-primary'
                              : 'neu-inset text-slate-600'
                          }`}
                        >
                          {key}
                        </span>
                        <div className={`flex-1 text-slate-800 pt-1 ${fontClass}`}>
                          <MathContent text={optionText} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-16 text-sm text-slate-500">
              Tidak ada soal tersedia untuk mata pelajaran ini.
            </div>
          )}

          {/* Question Bottom Action Bar */}
          <div className="mt-8 pt-5 border-t neu-divider flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold neu-btn rounded-full disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Sebelumnya</span>
            </button>

            {currentQuestion && (
              <button
                type="button"
                onClick={() => toggleDoubtfulLocalFirst(session.id, currentQuestion.id)}
                className={`inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-full transition-all ${
                  isDoubtful
                    ? 'cbt-soft-active text-amber-800'
                    : 'neu-btn'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isDoubtful ? 'cbt-text-primary' : ''}`} />
                <span>{isDoubtful ? 'Batalkan Ragu-ragu' : 'Ragu-ragu'}</span>
              </button>
            )}

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold cbt-btn-primary rounded-full"
              >
                <span>Selanjutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(true)}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-semibold cbt-btn-primary rounded-full"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Selesai & Kumpulkan</span>
              </button>
            )}
          </div>
        </section>

        {/* Right Deck: Tactile Circular Progress Ring + Grid Daftar Nomor Soal */}
        <aside className="lg:col-span-4 neu-card p-6 space-y-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-4 border-b neu-divider pb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Daftar Nomor Soal
              </h3>
              <p className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                {answeredCount} dari {questions.length} terjawab
              </p>
            </div>
            <NeuProgressRing
              percent={completionPct}
              size={84}
              sublabel="Selesai"
            />
          </div>

          <div className="grid grid-cols-5 gap-2.5">
            {questions.map((q, index) => {
              const essay = isEssayQuestion(q);
              const pgAns = session.answers[q.id];
              const answered = isQuestionAnswered(session, q);
              const doubtful = session.doubtfulQuestionIds.includes(q.id);
              const isCurrent = index === currentIdx;

              let btnStyle = 'neu-btn text-slate-700';
              if (doubtful) {
                btnStyle = 'cbt-soft-active text-amber-800';
              } else if (answered) {
                btnStyle = 'cbt-btn-primary';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(index)}
                  className={`relative h-10 rounded-xl font-mono text-xs font-bold tabular-nums transition-all flex items-center justify-center ${btnStyle} ${
                    isCurrent ? 'ring-2 ring-slate-700 ring-offset-2 ring-offset-[#EBEEF2]' : ''
                  }`}
                >
                  <span>{index + 1}</span>
                  {essay ? (
                    <span className="ml-0.5 text-[9px] font-bold opacity-85">
                      {answered ? '✓' : 'Es'}
                    </span>
                  ) : (
                    pgAns && (
                      <span className="ml-0.5 text-[10px] font-bold opacity-85">
                        {pgAns}
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="grid grid-cols-2 gap-2 pt-3 border-t neu-divider text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-md cbt-btn-primary shrink-0" />
              <span>Sudah Dijawab</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-md cbt-soft-active shrink-0" />
              <span>Ragu-ragu</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-md neu-btn shrink-0" />
              <span>Belum Dijawab</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-md neu-btn ring-2 ring-slate-700 shrink-0" />
              <span>Soal Aktif</span>
            </div>
          </div>

          {!isFullscreen && (
            <button
              type="button"
              onClick={requestEnterFullscreen}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold neu-btn text-amber-800 rounded-full"
            >
              <Maximize2 className="w-3.5 h-3.5 cbt-text-primary" />
              <span>Aktifkan Mode Layar Penuh</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="w-full py-2.5 px-5 text-xs font-semibold cbt-btn-primary rounded-full"
          >
            Selesai & Kumpulkan Ujian
          </button>
        </aside>
      </main>

      {/* Security Toast */}
      {securityToast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 neu-card-sm px-4 py-2.5 text-xs font-semibold text-slate-800 flex items-center gap-2 max-w-md border border-amber-300">
          <ShieldAlert className="w-4 h-4 cbt-text-primary shrink-0" />
          <span>{securityToast}</span>
        </div>
      )}

      {/* Fullscreen Reminder Bar if user exited fullscreen */}
      {!isFullscreen && (
        <div className="fixed bottom-4 right-4 z-40">
          <button
            type="button"
            onClick={requestEnterFullscreen}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cbt-btn-primary rounded-full"
          >
            <Expand className="w-3.5 h-3.5" />
            <span>Wajib Layar Penuh</span>
          </button>
        </div>
      )}

      {/* Violation Warning Modal (Violation 1 & 2) */}
      {violationModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full neu-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="neu-icon-tile w-11 h-11 rounded-2xl text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-rose-800">
                  Peringatan Pelanggaran ({violationModal.count} / 3)
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {violationModal.reason}
                </p>
              </div>
            </div>
            <div className="p-3.5 neu-inset rounded-xl text-xs text-rose-700">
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
              className="w-full py-2.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-full transition-colors"
            >
              Saya Mengerti, Lanjutkan Ujian (Layar Penuh)
            </button>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmSubmitOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full neu-card p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-800">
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
                className="px-4 py-2 text-xs font-semibold neu-btn rounded-full"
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
                className="px-5 py-2 text-xs font-semibold cbt-btn-primary rounded-full"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          onClick={() => setZoomImageUrl(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] neu-card p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomImageUrl(null)}
              className="absolute top-4 right-4 p-2 neu-icon-tile rounded-xl text-slate-700"
              aria-label="Tutup gambar"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={zoomImageUrl}
              alt="Perbesaran gambar soal"
              referrerPolicy="no-referrer"
              className="max-h-[82vh] w-auto object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};

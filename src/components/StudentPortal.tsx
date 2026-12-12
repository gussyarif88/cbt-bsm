import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useCbt } from '../context/CbtContext';
import { getSessionEssayStatus } from '../lib/scoring';
import { ExamSession, Student, Subject } from '../types/cbt';

interface StudentPortalProps {
  onEnterExam: (student: Student, subject: Subject, session: ExamSession) => void;
}

export const StudentPortal: React.FC<StudentPortalProps> = ({ onEnterExam }) => {
  const { state, isOnline, syncError, refreshFromCloud, startOrResumeSession } = useCbt();
  const [participantInput, setParticipantInput] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [fullscreenNote, setFullscreenNote] = useState<string | null>(null);
  const [refreshingCloud, setRefreshingCloud] = useState(false);
  const [refreshNote, setRefreshNote] = useState<{ ok: boolean; text: string } | null>(null);

  const hasSupabase = Boolean(
    state.supabaseConfig.url.trim() && state.supabaseConfig.anonKey.trim()
  );

  const handleManualRefresh = async () => {
    setRefreshingCloud(true);
    setRefreshNote(null);
    const res = await refreshFromCloud();
    setRefreshNote({
      ok: res.ok,
      text: res.ok ? 'Data terbaru dari Proktor berhasil dimuat.' : res.message,
    });
    setRefreshingCloud(false);
  };

  const normalizedInput = participantInput.trim().toUpperCase();

  // Verifikasi otomatis peserta dari database lokal
  const verifiedStudent = useMemo(() => {
    if (!normalizedInput) return null;
    return (
      state.students.find(
        (s) => s.participantNumber.toUpperCase() === normalizedInput
      ) ?? null
    );
  }, [normalizedInput, state.students]);

  const isNotFound = normalizedInput.length >= 4 && !verifiedStudent;

  const activeSubjects = useMemo(
    () => state.subjects.filter((s) => s.isActive),
    [state.subjects]
  );

  const selectedSubject = useMemo(
    () => activeSubjects.find((s) => s.id === selectedSubjectId) ?? null,
    [activeSubjects, selectedSubjectId]
  );

  const getStudentSessionForSubject = (subjectId: string): ExamSession | undefined => {
    if (!verifiedStudent) return undefined;
    return state.sessions.find(
      (ses) =>
        ses.participantNumber.toUpperCase() ===
          verifiedStudent.participantNumber.toUpperCase() &&
        ses.subjectId === subjectId
    );
  };

  const selectedSession = selectedSubject
    ? getStudentSessionForSubject(selectedSubject.id)
    : undefined;

  const selectedEssayStatus = useMemo(() => {
    if (!selectedSession || !selectedSubject) return null;
    const qs = state.questions.filter((q) => q.subjectId === selectedSubject.id);
    return getSessionEssayStatus(selectedSession, qs);
  }, [selectedSession, selectedSubject, state.questions]);

  const handleStartExam = async () => {
    if (!verifiedStudent || !selectedSubject) return;
    if (
      selectedSession &&
      (selectedSession.status === 'submitted' || selectedSession.status === 'locked')
    ) {
      return;
    }

    const questionCount = state.questions.filter(
      (q) => q.subjectId === selectedSubject.id
    ).length;
    if (questionCount === 0) {
      setFullscreenNote('Mata pelajaran ini belum memiliki butir soal. Hubungi Proktor.');
      return;
    }

    setFullscreenNote(null);
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Browser mungkin membatasi fullscreen pada iframe; ExamRoom akan menampilkan pengaman fullscreen
    }

    const session = startOrResumeSession(verifiedStudent, selectedSubject);
    onEnterExam(verifiedStudent, selectedSubject, session);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Kolom Kiri: Identitas Sekolah & Verifikasi Otomatis Peserta */}
        <div className="lg:col-span-5 neu-card p-6 sm:p-7">
          <div className="flex items-center gap-3.5 pb-5 border-b neu-divider">
            {state.schoolProfile.logoUrl ? (
              <div className="neu-icon-tile w-14 h-14 rounded-2xl p-1 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={state.schoolProfile.logoUrl}
                  alt={`Logo ${state.schoolProfile.schoolName}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-xl"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
            ) : null}
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-800 truncate">
                {state.schoolProfile.schoolName}
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                <span>Tahun Ajaran {state.schoolProfile.academicYear}</span>
                <span aria-hidden="true">·</span>
                <span>KKM {state.schoolProfile.kkm}</span>
              </div>
            </div>
          </div>

          <div className="pt-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold tracking-wide text-slate-700">
                Verifikasi Peserta Ujian
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Masukkan Nomor Peserta Ujian Anda. Sistem akan memverifikasi identitas secara otomatis dari penyimpanan lokal.
              </p>
            </div>

            <div>
              <label
                htmlFor="participant-number-input"
                className="block text-xs font-semibold text-slate-600 mb-2"
              >
                Nomor Peserta Ujian
              </label>
              <div className="flex items-center gap-3">
                <div className="neu-icon-tile w-11 h-11 rounded-xl flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4 cbt-text-primary" />
                </div>
                <input
                  id="participant-number-input"
                  type="text"
                  value={participantInput}
                  onChange={(e) => {
                    setParticipantInput(e.target.value);
                    setFullscreenNote(null);
                  }}
                  placeholder="Masukkan nomor peserta ujian"
                  className="flex-1 px-4 py-2.5 text-sm font-mono uppercase tracking-wide neu-inset rounded-xl text-slate-800 placeholder:text-slate-400"
                  autoComplete="off"
                />
              </div>
            </div>

            {/* Hasil Verifikasi Otomatis */}
            {verifiedStudent && (
              <div className="neu-card-sm p-4 space-y-1.5 border border-emerald-200/70">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Peserta Terdaftar & Terverifikasi</span>
                </div>
                <div className="text-base font-bold text-slate-800">
                  {verifiedStudent.fullName}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                  <span>{verifiedStudent.participantNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans">Kelas {verifiedStudent.className}</span>
                </div>
              </div>
            )}

            {isNotFound && (
              <div className="neu-card-sm p-4 flex items-start gap-2.5 border border-rose-200/80">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-rose-700">
                    Nomor Ujian Tidak Terdaftar
                  </div>
                  <p className="text-xs text-rose-600 mt-0.5">
                    Nomor peserta <span className="font-mono font-semibold">{normalizedInput}</span> tidak ditemukan. Periksa kembali kartu ujian atau hubungi Proktor.
                  </p>
                </div>
              </div>
            )}

            {/* Tata Tertib & Protokol Anti-Curang */}
            <div className="pt-4 border-t neu-divider">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 mb-2.5">
                <span className="neu-icon-tile w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-3.5 h-3.5 cbt-text-primary" />
                </span>
                <span>Protokol Keamanan Ruang Ujian</span>
              </div>
              <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-5">
                <li>Ujian wajib dijalankan dalam mode Layar Penuh (Full-Screen).</li>
                <li>Meninggalkan tab atau jendela browser lebih dari 5 detik dicatat sebagai pelanggaran.</li>
                <li>Pada pelanggaran ke-3, ujian dihentikan otomatis (Auto-Submit) dan akun terkunci.</li>
                <li>Klik kanan, salin-tempel (Copy/Paste), dan Inspect Element dinonaktifkan.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Pemilihan Mata Pelajaran Ujian Dinamis */}
        <div className="lg:col-span-7 neu-card p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b neu-divider">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Daftar Mata Pelajaran Ujian Aktif
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih jadwal ujian yang tersedia untuk mulai mengerjakan soal.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              {hasSupabase && isOnline && (
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  disabled={refreshingCloud}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold neu-btn rounded-full disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 cbt-text-primary ${refreshingCloud ? 'animate-spin' : ''}`} />
                  <span>{refreshingCloud ? 'Memuat...' : 'Muat Ulang Data'}</span>
                </button>
              )}
              <span className="text-xs font-semibold text-slate-500 tabular-nums whitespace-nowrap">
                {activeSubjects.length} Ujian Aktif
              </span>
            </div>
          </div>

          {!hasSupabase && (
            <div className="mt-3 p-3.5 neu-inset rounded-xl text-xs text-amber-800">
              Perangkat ini belum terhubung ke Supabase Cloud. Jika membuka dari HP lain, minta Proktor membagikan lewat tombol <strong>Salin Link + Kunci Sync</strong> di menu Database.
            </div>
          )}

          {hasSupabase && (refreshNote || syncError) && (
            <div
              className={`mt-3 p-3 neu-inset rounded-xl text-xs font-medium ${
                refreshNote?.ok ? 'text-emerald-700' : 'text-amber-800'
              }`}
            >
              {refreshNote?.text ?? syncError}
            </div>
          )}

          {activeSubjects.length === 0 ? (
            <div className="py-12 text-center">
              <div className="neu-icon-tile w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-slate-400" />
              </div>
              <div className="text-sm font-semibold text-slate-700">
                Belum Ada Ujian yang Diaktifkan
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Admin / Proktor belum mengaktifkan jadwal mata pelajaran saat ini.
              </p>
            </div>
          ) : (
            <div className="divide-y neu-divider mt-2">
              {activeSubjects.map((subject) => {
                const subjectQuestions = state.questions.filter(
                  (q) => q.subjectId === subject.id
                );
                const questionCount = subjectQuestions.length;
                const session = getStudentSessionForSubject(subject.id);
                const essayStatus = session
                  ? getSessionEssayStatus(session, subjectQuestions)
                  : null;
                const isSelected = selectedSubjectId === subject.id;

                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubjectId(subject.id);
                      setFullscreenNote(null);
                    }}
                    className={`w-full text-left py-4 px-4 my-1.5 rounded-2xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isSelected
                        ? 'cbt-soft-active'
                        : 'hover:bg-white/40'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {/* Tactile Circular Radio Indicator */}
                      <span className="neu-radio-outer w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                        {isSelected ? (
                          <span className="neu-radio-dot w-3.5 h-3.5 rounded-full" />
                        ) : (
                          <span className="neu-radio-inner-empty w-3.5 h-3.5 rounded-full" />
                        )}
                      </span>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-slate-700">
                            {subject.code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            {subject.durationMinutes} Menit
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{questionCount} Soal</span>
                        </div>
                        <div className="text-sm font-semibold text-slate-800">
                          {subject.name}
                        </div>
                        {subject.description && (
                          <p className="text-xs text-slate-500 line-clamp-1">
                            {subject.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2 pl-10 sm:pl-0">
                      {session?.status === 'submitted' && (
                        essayStatus?.needsManualGrading ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <Clock className="w-4 h-4" />
                            Menunggu Koreksi Essay
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            Selesai ({(essayStatus?.percentage ?? session.percentage).toFixed(0)})
                          </span>
                        )
                      )}
                      {session?.status === 'locked' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                          <Lock className="w-4 h-4" />
                          Terkunci (Hubungi Proktor)
                        </span>
                      )}
                      {session?.status === 'in_progress' && (
                        <span className="text-xs font-semibold text-amber-700">
                          Sedang Berlangsung
                        </span>
                      )}
                      {!session && verifiedStudent && (
                        <span className="text-xs font-semibold cbt-text-primary">
                          Siap Dikerjakan
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {fullscreenNote && (
            <div className="mt-4 p-3 neu-card-sm border border-rose-200 text-xs text-rose-700">
              {fullscreenNote}
            </div>
          )}

          {selectedSession?.status === 'locked' && (
            <div className="mt-4 p-4 neu-card-sm border border-rose-200 flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-800">
                <span className="font-semibold block">Sesi Ujian Terkunci</span>
                Akun ujian Anda pada mata pelajaran ini dihentikan karena mencapai batas 3x pelanggaran atau kendala teknis. Minta Proktor melakukan <strong>Reset Peserta Terkunci</strong> di panel Admin.
              </div>
            </div>
          )}

          {selectedSession?.status === 'submitted' && (
            selectedEssayStatus?.needsManualGrading ? (
              <div className="mt-4 p-4 neu-card-sm border border-amber-200 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  <span className="font-semibold block">
                    Ujian Sudah Dikumpulkan · Menunggu Koreksi Guru
                  </span>
                  {selectedEssayStatus.pgMaxScore > 0 ? (
                    <>
                      Skor PG sementara:{' '}
                      <span className="font-mono font-bold tabular-nums">
                        {selectedEssayStatus.pgScore}/{selectedEssayStatus.pgMaxScore} poin
                      </span>
                      . Nilai akhir akan tampil setelah guru menilai {selectedEssayStatus.totalEssay} soal essay.
                    </>
                  ) : (
                    <>
                      Jawaban essay Anda telah tersimpan. Nilai akhir akan tampil setelah guru selesai memeriksa.
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-4 p-4 neu-card-sm border border-emerald-200 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900">
                  <span className="font-semibold block">Ujian Sudah Dikumpulkan</span>
                  Nilai Anda:{' '}
                  <span className="font-mono font-bold tabular-nums">
                    {(selectedEssayStatus?.percentage ?? selectedSession.percentage).toFixed(1)}
                  </span>{' '}
                  ({selectedEssayStatus?.score ?? selectedSession.score}/
                  {selectedEssayStatus?.maxScore ?? selectedSession.maxScore} poin).
                </div>
              </div>
            )
          )}

          <div className="mt-6 pt-5 border-t neu-divider flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-500">
              {!verifiedStudent
                ? 'Langkah 1: Verifikasi Nomor Peserta terlebih dahulu.'
                : !selectedSubject
                  ? 'Langkah 2: Pilih mata pelajaran yang ingin dikerjakan.'
                  : `Siap masuk ruang ujian ${selectedSubject.name} (Mode Layar Penuh).`}
            </div>

            <button
              type="button"
              onClick={handleStartExam}
              disabled={
                !verifiedStudent ||
                !selectedSubject ||
                selectedSession?.status === 'submitted' ||
                selectedSession?.status === 'locked'
              }
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold cbt-btn-primary rounded-full disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <span>
                {selectedSession?.status === 'in_progress'
                  ? 'Lanjutkan Ujian'
                  : 'Masuk Ruang Ujian'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useCbt } from '../context/CbtContext';
import { ExamSession, Student, Subject } from '../types/cbt';

interface StudentPortalProps {
  onEnterExam: (student: Student, subject: Subject, session: ExamSession) => void;
}

export const StudentPortal: React.FC<StudentPortalProps> = ({ onEnterExam }) => {
  const { state, startOrResumeSession } = useCbt();
  const [participantInput, setParticipantInput] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [fullscreenNote, setFullscreenNote] = useState<string | null>(null);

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
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
          <div className="flex items-center gap-3.5 pb-5 border-b border-slate-100">
            {state.schoolProfile.logoUrl ? (
              <img
                src={state.schoolProfile.logoUrl}
                alt={`Logo ${state.schoolProfile.schoolName}`}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-lg object-contain border border-slate-200 bg-slate-50 p-0.5 shrink-0"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : null}
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 truncate">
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
              <h2 className="text-base font-semibold text-slate-900">
                Verifikasi Peserta Ujian
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Masukkan Nomor Peserta Ujian Anda. Sistem akan memverifikasi identitas secara otomatis dari penyimpanan lokal.
              </p>
            </div>

            <div>
              <label
                htmlFor="participant-number-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Nomor Peserta Ujian
              </label>
              <input
                id="participant-number-input"
                type="text"
                value={participantInput}
                onChange={(e) => {
                  setParticipantInput(e.target.value);
                  setFullscreenNote(null);
                }}
                placeholder="Masukkan nomor peserta ujian"
                className="w-full px-3.5 py-2.5 text-sm font-mono uppercase tracking-wide bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-colors"
                autoComplete="off"
              />
            </div>

            {/* Hasil Verifikasi Otomatis */}
            {verifiedStudent && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-lg space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>Peserta Terdaftar & Terverifikasi</span>
                </div>
                <div className="text-base font-bold text-slate-900">
                  {verifiedStudent.fullName}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600 font-mono">
                  <span>{verifiedStudent.participantNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans">Kelas {verifiedStudent.className}</span>
                </div>
              </div>
            )}

            {isNotFound && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-rose-800">
                    Nomor Ujian Tidak Terdaftar
                  </div>
                  <p className="text-xs text-rose-700 mt-0.5">
                    Nomor peserta <span className="font-mono font-semibold">{normalizedInput}</span> tidak ditemukan. Periksa kembali kartu ujian atau hubungi Proktor.
                  </p>
                </div>
              </div>
            )}

            {/* Tata Tertib & Protokol Anti-Curang */}
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Protokol Keamanan Ruang Ujian</span>
              </div>
              <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-4">
                <li>Ujian wajib dijalankan dalam mode Layar Penuh (Full-Screen).</li>
                <li>Meninggalkan tab atau jendela browser lebih dari 5 detik dicatat sebagai pelanggaran.</li>
                <li>Pada pelanggaran ke-3, ujian dihentikan otomatis (Auto-Submit) dan akun terkunci.</li>
                <li>Klik kanan, salin-tempel (Copy/Paste), dan Inspect Element dinonaktifkan.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Pemilihan Mata Pelajaran Ujian Dinamis */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Daftar Mata Pelajaran Ujian Aktif
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih jadwal ujian yang tersedia untuk mulai mengerjakan soal.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
              {activeSubjects.length} Ujian Aktif
            </span>
          </div>

          {activeSubjects.length === 0 ? (
            <div className="py-12 text-center">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <div className="text-sm font-medium text-slate-700">
                Belum Ada Ujian yang Diaktifkan
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Admin / Proktor belum mengaktifkan jadwal mata pelajaran saat ini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 mt-2">
              {activeSubjects.map((subject) => {
                const questionCount = state.questions.filter(
                  (q) => q.subjectId === subject.id
                ).length;
                const session = getStudentSessionForSubject(subject.id);
                const isSelected = selectedSubjectId === subject.id;
                const isFinished =
                  session?.status === 'submitted' || session?.status === 'locked';

                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubjectId(subject.id);
                      setFullscreenNote(null);
                    }}
                    className={`w-full text-left py-4 px-4 -mx-2 sm:mx-0 rounded-lg transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isSelected
                        ? 'cbt-soft-active border'
                        : 'hover:bg-slate-50'
                    }`}
                  >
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
                      <div className="text-sm font-semibold text-slate-900">
                        {subject.name}
                      </div>
                      {subject.description && (
                        <p className="text-xs text-slate-500 line-clamp-1">
                          {subject.description}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {session?.status === 'submitted' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          Selesai ({session.percentage.toFixed(0)})
                        </span>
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
                        <span className="text-xs font-medium text-blue-700">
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
            <div className="mt-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
              {fullscreenNote}
            </div>
          )}

          {selectedSession?.status === 'locked' && (
            <div className="mt-4 p-4 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-800">
                <span className="font-semibold block">Sesi Ujian Terkunci</span>
                Akun ujian Anda pada mata pelajaran ini dihentikan karena mencapai batas 3x pelanggaran atau kendala teknis. Minta Proktor melakukan <strong>Reset Peserta Terkunci</strong> di panel Admin.
              </div>
            </div>
          )}

          {selectedSession?.status === 'submitted' && (
            <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-900">
                <span className="font-semibold block">Ujian Sudah Dikumpulkan</span>
                Nilai Anda: <span className="font-mono font-bold tabular-nums">{selectedSession.percentage.toFixed(1)}</span> ({selectedSession.score}/{selectedSession.maxScore} poin).
              </div>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold cbt-btn-primary rounded-lg transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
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

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useCbt } from '../../context/CbtContext';
import {
  exportExamRecapExcel,
  exportOfficialPdfReport,
} from '../../lib/exportUtils';
import {
  clampEssayScore,
  computeSessionTotals,
  countAnsweredQuestions,
  getSessionEssayStatus,
  isEssayQuestion,
} from '../../lib/scoring';
import { ExamSession } from '../../types/cbt';
import { MathContent } from '../MathContent';

export const AdminRecapTab: React.FC = () => {
  const { state, resetStudentSession, submitExamSession, gradeEssayAnswers } = useCbt();
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'needs_grading' | 'submitted' | 'locked' | 'in_progress'
  >('ALL');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Modal Penilaian Manual Essay
  const [gradingSessionId, setGradingSessionId] = useState<string | null>(null);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [draftFeedback, setDraftFeedback] = useState<Record<string, string>>({});

  const classList = useMemo(() => {
    const set = new Set<string>();
    state.students.forEach((st) => {
      if (st.className.trim()) set.add(st.className.trim());
    });
    state.sessions.forEach((ses) => {
      if (ses.className.trim()) set.add(ses.className.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [state.students, state.sessions]);

  const selectedSubject = useMemo(
    () => state.subjects.find((s) => s.id === subjectFilter) ?? null,
    [state.subjects, subjectFilter]
  );

  const questionsBySubject = useMemo(() => {
    const map = new Map<string, typeof state.questions>();
    for (const q of state.questions) {
      const arr = map.get(q.subjectId) ?? [];
      arr.push(q);
      map.set(q.subjectId, arr);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a.orderIndex - b.orderIndex);
    }
    return map;
  }, [state.questions]);

  const needsGradingCount = useMemo(() => {
    return state.sessions.filter((ses) => {
      if (ses.status === 'in_progress') return false;
      const qs = questionsBySubject.get(ses.subjectId) ?? [];
      return getSessionEssayStatus(ses, qs).needsManualGrading;
    }).length;
  }, [state.sessions, questionsBySubject]);

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.sessions.filter((ses) => {
      if (subjectFilter !== 'ALL' && ses.subjectId !== subjectFilter) return false;
      if (classFilter !== 'ALL' && ses.className.trim() !== classFilter) return false;
      if (statusFilter === 'needs_grading') {
        if (ses.status === 'in_progress') return false;
        const qs = questionsBySubject.get(ses.subjectId) ?? [];
        if (!getSessionEssayStatus(ses, qs).needsManualGrading) return false;
      } else if (statusFilter !== 'ALL' && ses.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ses.participantNumber.toLowerCase().includes(q) ||
        ses.studentName.toLowerCase().includes(q) ||
        ses.className.toLowerCase().includes(q)
      );
    });
  }, [state.sessions, subjectFilter, classFilter, statusFilter, search, questionsBySubject]);

  const subjectDurationMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const sub of state.subjects) {
      map.set(sub.id, sub.durationMinutes);
    }
    return map;
  }, [state.subjects]);

  const expiredInProgressSessions = useMemo(() => {
    const nowMs = Date.now();
    return state.sessions.filter((ses) => {
      if (ses.status !== 'in_progress') return false;
      const durationMin = subjectDurationMap.get(ses.subjectId);
      if (!durationMin) return false;
      const endMs = new Date(ses.startedAt).getTime() + durationMin * 60 * 1000;
      return Number.isFinite(endMs) && nowMs > endMs;
    });
  }, [state.sessions, subjectDurationMap]);

  const handleReset = (sessionId: string, studentName: string) => {
    resetStudentSession(sessionId);
    setFeedback(
      `Status ujian ${studentName} telah dibuka kuncinya & direset. Peserta dapat mengikuti ujian ulang/susulan.`
    );
  };

  const handleForceComplete = (ses: ExamSession) => {
    const updated = submitExamSession(ses.id, 'manual');
    const scoreStr = updated ? updated.percentage.toFixed(1) : ses.percentage.toFixed(1);
    setFeedback(
      `Sesi ujian ${ses.studentName} diselesaikan oleh Proktor tanpa menghapus jawaban (Nilai tercatat: ${scoreStr}).`
    );
  };

  const handleCompleteExpiredAll = () => {
    if (expiredInProgressSessions.length === 0) return;
    let count = 0;
    for (const ses of expiredInProgressSessions) {
      submitExamSession(ses.id, 'timeout');
      count += 1;
    }
    setFeedback(
      `${count} sesi ujian yang waktunya sudah habis berhasil diselesaikan otomatis oleh Proktor.`
    );
  };

  const openGradingModal = (ses: ExamSession) => {
    const qs = (questionsBySubject.get(ses.subjectId) ?? []).filter(isEssayQuestion);
    const initialScores: Record<string, string> = {};
    const initialFeedback: Record<string, string> = {};
    for (const q of qs) {
      const existingScore = ses.essayScores?.[q.id];
      initialScores[q.id] =
        typeof existingScore === 'number' && Number.isFinite(existingScore)
          ? String(existingScore)
          : '';
      initialFeedback[q.id] = ses.essayFeedback?.[q.id] ?? '';
    }
    setDraftScores(initialScores);
    setDraftFeedback(initialFeedback);
    setGradingSessionId(ses.id);
  };

  const gradingSession = useMemo(
    () => state.sessions.find((s) => s.id === gradingSessionId) ?? null,
    [state.sessions, gradingSessionId]
  );

  const gradingSubjectQuestions = useMemo(
    () => (gradingSession ? questionsBySubject.get(gradingSession.subjectId) ?? [] : []),
    [gradingSession, questionsBySubject]
  );

  const gradingEssayQuestions = useMemo(
    () => gradingSubjectQuestions.filter(isEssayQuestion),
    [gradingSubjectQuestions]
  );

  const liveGradingPreview = useMemo(() => {
    if (!gradingSession) return null;
    const numericScores: Record<string, number> = {};
    for (const q of gradingEssayQuestions) {
      const raw = (draftScores[q.id] ?? '').trim();
      if (raw !== '') {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          numericScores[q.id] = clampEssayScore(parsed, q.weight || 1);
        }
      }
    }
    const breakdown = computeSessionTotals(
      gradingSession.answers,
      numericScores,
      gradingSubjectQuestions
    );
    const gradedCount = Object.keys(numericScores).length;
    return {
      numericScores,
      breakdown,
      gradedCount,
      allGraded:
        gradingEssayQuestions.length > 0 &&
        gradedCount === gradingEssayQuestions.length,
    };
  }, [gradingSession, gradingEssayQuestions, gradingSubjectQuestions, draftScores]);

  const handleSaveEssayGrading = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSession || !liveGradingPreview) return;

    gradeEssayAnswers(
      gradingSession.id,
      liveGradingPreview.numericScores,
      draftFeedback
    );
    setFeedback(
      liveGradingPreview.allGraded
        ? `Penilaian essay untuk ${gradingSession.studentName} berhasil disimpan (${liveGradingPreview.gradedCount}/${gradingEssayQuestions.length} soal dinilai). Nilai akhir: ${liveGradingPreview.breakdown.percentage.toFixed(1)}.`
        : `Penilaian essay sebagian untuk ${gradingSession.studentName} disimpan (${liveGradingPreview.gradedCount}/${gradingEssayQuestions.length} soal dinilai).`
    );
    setGradingSessionId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            Rekap Nilai, Koreksi Essay & Reset Peserta
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Filter hasil ujian per mata pelajaran atau kelas, nilai jawaban essay siswa secara manual, ekspor Excel/PDF resmi, atau reset peserta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {expiredInProgressSessions.length > 0 && (
            <button
              type="button"
              onClick={handleCompleteExpiredAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold neu-btn text-emerald-800 rounded-full whitespace-nowrap"
              title="Finalisasi sesi yang masih berstatus Sedang Ujian padahal durasi waktunya sudah habis"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>Selesaikan Sesi Habis Waktu ({expiredInProgressSessions.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const subjectLabel = selectedSubject ? selectedSubject.code : 'Semua_Mapel';
              const fullLabel =
                classFilter !== 'ALL' ? `${subjectLabel}_${classFilter}` : subjectLabel;
              exportExamRecapExcel(
                filteredSessions,
                state.schoolProfile,
                fullLabel,
                state.questions
              );
            }}
            disabled={filteredSessions.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold neu-btn rounded-full disabled:opacity-45 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Ekspor Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              exportOfficialPdfReport(
                filteredSessions,
                state.schoolProfile,
                selectedSubject,
                classFilter,
                state.questions
              )
            }
            disabled={filteredSessions.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cbt-btn-primary rounded-full disabled:opacity-45 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Cetak Laporan Resmi PDF</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 neu-card-sm border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between gap-3">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 hover:text-emerald-900 shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="SEARCH..."
              className="pl-8 pr-3 py-1.5 text-xs neu-inset rounded-xl text-slate-800 placeholder:text-slate-400 w-48"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter Mata Pelajaran"
            className="px-3 py-1.5 text-xs neu-inset rounded-xl text-slate-700"
          >
            <option value="ALL">Semua Mata Pelajaran</option>
            {state.subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.code} — {sub.name}
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter Kelas"
            className="px-3 py-1.5 text-xs neu-inset rounded-xl text-slate-700"
          >
            <option value="ALL">Semua Kelas</option>
            {classList.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 neu-inset rounded-xl">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                {
                  id: 'needs_grading',
                  label:
                    needsGradingCount > 0
                      ? `Perlu Koreksi Essay (${needsGradingCount})`
                      : 'Perlu Koreksi Essay',
                },
                { id: 'submitted', label: 'Selesai' },
                { id: 'in_progress', label: 'Berlangsung' },
                { id: 'locked', label: 'Terkunci' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  statusFilter === st.id
                    ? 'neu-pill-active'
                    : st.id === 'needs_grading' && needsGradingCount > 0
                      ? 'text-amber-700 hover:text-amber-900'
                      : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-500 tabular-nums">
          {filteredSessions.length} sesi tercatat · KKM {state.schoolProfile.kkm}
        </div>
      </div>

      {/* Results Table */}
      <div className="neu-card overflow-hidden">
        {filteredSessions.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Belum ada data hasil ujian yang sesuai filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse neu-table">
              <thead>
                <tr className="text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">No. Peserta</th>
                  <th className="py-3 px-4">Nama Peserta</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4 text-right">Nilai</th>
                  <th className="py-3 px-4 text-right">Pelanggaran</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Penilaian &amp; Reset</th>
                </tr>
              </thead>
              <tbody className="text-xs">
                {filteredSessions.map((ses) => {
                  const subjectQuestions = questionsBySubject.get(ses.subjectId) ?? [];
                  const essayStatus = getSessionEssayStatus(ses, subjectQuestions);
                  const answeredTotal = countAnsweredQuestions(ses, subjectQuestions);
                  const pendingEssay =
                    ses.status !== 'in_progress' && essayStatus.needsManualGrading;
                  const passed = essayStatus.percentage >= state.schoolProfile.kkm;
                  const durationMin = subjectDurationMap.get(ses.subjectId);
                  const isTimeExpired =
                    ses.status === 'in_progress' &&
                    typeof durationMin === 'number' &&
                    Date.now() > new Date(ses.startedAt).getTime() + durationMin * 60 * 1000;

                  return (
                    <tr key={ses.id}>
                      <td className="py-3.5 px-6 font-mono font-semibold text-slate-800">
                        {ses.participantNumber}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-800">
                        {ses.studentName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{ses.className}</td>
                      <td className="py-3.5 px-4 text-slate-700">{ses.subjectName}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                        {ses.status === 'in_progress' ? (
                          <div className="inline-flex flex-col items-end">
                            <span
                              className={`font-bold ${
                                essayStatus.needsManualGrading
                                  ? 'text-amber-700'
                                  : passed
                                    ? 'text-emerald-700'
                                    : 'text-slate-700'
                              }`}
                            >
                              {essayStatus.needsManualGrading
                                ? `PG ${essayStatus.pgScore}/${essayStatus.pgMaxScore}`
                                : essayStatus.percentage.toFixed(1)}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Sementara · {answeredTotal}/{subjectQuestions.length} soal
                            </span>
                          </div>
                        ) : pendingEssay ? (
                          <div className="inline-flex flex-col items-end">
                            <span className="font-semibold text-amber-700">
                              Menunggu
                            </span>
                            <span className="text-[11px] text-slate-500">
                              PG {essayStatus.pgScore}/{essayStatus.pgMaxScore}
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex flex-col items-end">
                            <span
                              className={`font-bold ${
                                passed ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {essayStatus.percentage.toFixed(1)}
                            </span>
                            {essayStatus.hasEssay && (
                              <span className="text-[11px] text-slate-500">
                                PG {essayStatus.pgScore} + Es {essayStatus.essayScore}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                        <span
                          className={
                            ses.violations.length > 0
                              ? 'text-rose-700 font-semibold'
                              : 'text-slate-500'
                          }
                        >
                          {ses.violations.length}/3
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-semibold ${
                            ses.status === 'in_progress'
                              ? isTimeExpired
                                ? 'text-amber-700'
                                : 'text-blue-700'
                              : pendingEssay
                                ? 'text-amber-700'
                                : ses.status === 'locked'
                                  ? 'text-rose-700'
                                  : passed
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                          }`}
                        >
                          {ses.status === 'in_progress'
                            ? isTimeExpired
                              ? 'Waktu Habis (Belum Dikumpul)'
                              : 'Sedang Ujian'
                            : pendingEssay
                              ? `Menunggu Koreksi (${essayStatus.gradedEssay}/${essayStatus.totalEssay})`
                              : ses.status === 'locked'
                                ? 'Terkunci (Pelanggaran)'
                                : passed
                                  ? 'Selesai · Lulus'
                                  : 'Selesai · Remedial'}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {ses.status === 'in_progress' && (
                            <button
                              type="button"
                              onClick={() => handleForceComplete(ses)}
                              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold cbt-btn-primary rounded-full whitespace-nowrap"
                              title="Tandai sesi sebagai Selesai & simpan nilai saat ini tanpa menghapus jawaban siswa"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Selesaikan</span>
                            </button>
                          )}

                          {essayStatus.hasEssay && (
                            <button
                              type="button"
                              onClick={() => openGradingModal(ses)}
                              className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${
                                essayStatus.needsManualGrading && ses.status !== 'in_progress'
                                  ? 'cbt-btn-primary'
                                  : 'neu-btn cbt-text-primary'
                              }`}
                              title="Buka lembar jawaban essay siswa untuk penilaian manual guru"
                            >
                              <ClipboardCheck className="w-3 h-3" />
                              <span>
                                {essayStatus.needsManualGrading
                                  ? 'Nilai Essay'
                                  : 'Ubah Nilai Essay'}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleReset(ses.id, ses.studentName)}
                            className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold neu-btn text-amber-800 rounded-full whitespace-nowrap"
                            title="Reset sesi peserta agar dapat mengulang atau melanjutkan ujian susulan"
                          >
                            <RotateCcw className="w-3 h-3 cbt-text-primary" />
                            <span>Reset Ujian</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Penilaian Manual Essay oleh Guru */}
      {gradingSession && liveGradingPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-essay-grading-title"
        >
          <div className="neu-card w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b neu-divider flex items-start justify-between gap-4">
              <div>
                <h3
                  id="modal-essay-grading-title"
                  className="text-base font-bold text-slate-800"
                >
                  Penilaian Manual Soal Essay
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  <span className="font-semibold text-slate-700">
                    {gradingSession.studentName}
                  </span>{' '}
                  (<span className="font-mono">{gradingSession.participantNumber}</span> ·{' '}
                  {gradingSession.className}) — {gradingSession.subjectName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGradingSessionId(null)}
                className="neu-btn w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-slate-800 shrink-0"
                aria-label="Tutup modal penilaian essay"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Score Summary Strip */}
            <div className="px-6 py-3 border-b neu-divider bg-slate-50/70 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Skor Pilihan Ganda</span>
                <span className="font-mono font-bold text-slate-800 tabular-nums">
                  {liveGradingPreview.breakdown.pgScore} /{' '}
                  {liveGradingPreview.breakdown.pgMaxScore} poin
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Skor Essay (Saat Ini)</span>
                <span className="font-mono font-bold text-slate-800 tabular-nums">
                  {liveGradingPreview.breakdown.essayScore} /{' '}
                  {liveGradingPreview.breakdown.essayMaxScore} poin
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Progress Koreksi</span>
                <span className="font-mono font-bold text-slate-800 tabular-nums">
                  {liveGradingPreview.gradedCount} / {gradingEssayQuestions.length} soal
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Prediksi Nilai Akhir</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    !liveGradingPreview.allGraded
                      ? 'text-amber-700'
                      : liveGradingPreview.breakdown.percentage >=
                          state.schoolProfile.kkm
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                  }`}
                >
                  {liveGradingPreview.breakdown.percentage.toFixed(1)} (
                  {liveGradingPreview.breakdown.percentage >= state.schoolProfile.kkm
                    ? 'Lulus KKM'
                    : 'Remedial'}
                  )
                </span>
              </div>
            </div>

            {/* Essay Questions List */}
            <form
              onSubmit={handleSaveEssayGrading}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
            >
              {gradingEssayQuestions.map((q, essayIdx) => {
                const overallOrder =
                  gradingSubjectQuestions.findIndex((item) => item.id === q.id) + 1;
                const studentAnswer = (gradingSession.essayAnswers?.[q.id] ?? '').trim();
                const maxWeight = Math.max(1, q.weight || 1);
                const currentScoreVal = draftScores[q.id] ?? '';

                return (
                  <div key={q.id} className="neu-card-sm p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                        <span className="font-mono cbt-text-primary">
                          Soal #{overallOrder || essayIdx + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Essay #{essayIdx + 1}</span>
                      </div>
                      <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                        Bobot Maksimal: {maxWeight} poin
                      </span>
                    </div>

                    {/* Question Prompt */}
                    <div className="text-sm text-slate-800 leading-relaxed">
                      <MathContent text={q.prompt} />
                    </div>

                    {q.imageUrl && (
                      <div className="max-w-xs">
                        <img
                          src={q.imageUrl}
                          alt={`Lampiran soal #${overallOrder}`}
                          referrerPolicy="no-referrer"
                          className="max-h-40 rounded-xl border border-slate-200 object-contain"
                        />
                      </div>
                    )}

                    {/* Student Answer */}
                    <div>
                      <div className="text-xs font-semibold text-slate-600 mb-1.5">
                        Jawaban Peserta:
                      </div>
                      <div className="neu-inset rounded-xl p-3.5 text-xs sm:text-sm text-slate-800 leading-relaxed">
                        {studentAnswer ? (
                          <div className="whitespace-pre-wrap">{studentAnswer}</div>
                        ) : (
                          <span className="italic text-slate-400">
                            Peserta tidak mengisi jawaban pada soal ini.
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Teacher Rubric Reference */}
                    {q.essayAnswerKey && (
                      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 text-xs text-emerald-950">
                        <div className="font-semibold text-emerald-800 mb-1">
                          Pedoman Jawaban / Rubrik Guru:
                        </div>
                        <div className="leading-relaxed">
                          <MathContent text={q.essayAnswerKey} />
                        </div>
                      </div>
                    )}

                    {/* Score Input + Quick Presets + Feedback */}
                    <div className="pt-2 border-t neu-divider grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      <div className="md:col-span-5 space-y-1.5">
                        <label
                          htmlFor={`essay-score-${q.id}`}
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Nilai Guru (0 – {maxWeight})
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            id={`essay-score-${q.id}`}
                            type="number"
                            min={0}
                            max={maxWeight}
                            step="0.5"
                            value={currentScoreVal}
                            onChange={(e) =>
                              setDraftScores((prev) => ({
                                ...prev,
                                [q.id]: e.target.value,
                              }))
                            }
                            placeholder={`0 - ${maxWeight}`}
                            className="w-24 px-3 py-1.5 text-sm font-mono font-bold tabular-nums neu-inset rounded-xl text-slate-800"
                          />
                          <div className="inline-flex items-center gap-1">
                            {[
                              { label: '0', ratio: 0 },
                              { label: '50%', ratio: 0.5 },
                              { label: '75%', ratio: 0.75 },
                              { label: '100%', ratio: 1 },
                            ].map((preset) => {
                              const val =
                                Math.round(maxWeight * preset.ratio * 10) / 10;
                              const isActive = currentScoreVal === String(val);
                              return (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() =>
                                    setDraftScores((prev) => ({
                                      ...prev,
                                      [q.id]: String(val),
                                    }))
                                  }
                                  className={`px-2 py-1 text-[11px] font-semibold rounded-lg transition-all ${
                                    isActive
                                      ? 'cbt-btn-primary'
                                      : 'neu-btn text-slate-600'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="md:col-span-7 space-y-1.5">
                        <label
                          htmlFor={`essay-note-${q.id}`}
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Catatan / Umpan Balik Guru (Opsional)
                        </label>
                        <input
                          id={`essay-note-${q.id}`}
                          type="text"
                          value={draftFeedback[q.id] ?? ''}
                          onChange={(e) =>
                            setDraftFeedback((prev) => ({
                              ...prev,
                              [q.id]: e.target.value,
                            }))
                          }
                          placeholder="Contoh: Langkah penyelesaian benar, kurang satuan akhir."
                          className="w-full px-3 py-1.5 text-xs neu-inset rounded-xl text-slate-800 placeholder:text-slate-400"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t neu-divider">
                <span className="text-xs text-slate-500">
                  Nilai yang disimpan langsung terhitung ke rekap dan disinkronkan ke cloud jika terhubung.
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setGradingSessionId(null)}
                    className="px-4 py-2 text-xs font-semibold neu-btn rounded-full text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold cbt-btn-primary rounded-full"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Simpan Penilaian Essay</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

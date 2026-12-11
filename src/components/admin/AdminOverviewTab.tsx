import React, { useMemo } from 'react';
import { AlertTriangle, BookOpen, Database, ShieldAlert, TrendingUp, Users } from 'lucide-react';
import { useCbt } from '../../context/CbtContext';
import { getSessionEssayStatus } from '../../lib/scoring';
import { NeuProgressRing } from '../NeuControls';

interface AdminOverviewTabProps {
  onNavigateTab: (
    tab: 'overview' | 'students' | 'subjects' | 'questions' | 'recap' | 'profile' | 'database'
  ) => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({ onNavigateTab }) => {
  const { state, syncError } = useCbt();

  const stats = useMemo(() => {
    const activeSubjects = state.subjects.filter((s) => s.isActive);
    const finishedSessions = state.sessions.filter((s) => s.status !== 'in_progress');
    const sessionStatuses = finishedSessions.map((s) => ({
      session: s,
      essayStatus: getSessionEssayStatus(
        s,
        state.questions.filter((q) => q.subjectId === s.subjectId)
      ),
    }));
    const gradedSessions = sessionStatuses.filter(
      ({ essayStatus }) => !essayStatus.needsManualGrading
    );
    const pendingEssayCount = finishedSessions.length - gradedSessions.length;

    const avgScore =
      gradedSessions.length > 0
        ? gradedSessions.reduce((sum, item) => sum + item.essayStatus.percentage, 0) /
          gradedSessions.length
        : 0;
    const passedCount = gradedSessions.filter(
      (item) => item.essayStatus.percentage >= state.schoolProfile.kkm
    ).length;
    const passRate =
      gradedSessions.length > 0 ? (passedCount / gradedSessions.length) * 100 : 0;
    const totalViolations = state.sessions.reduce(
      (sum, s) => sum + s.violations.length,
      0
    );
    const lockedCount = state.sessions.filter((s) => s.status === 'locked').length;
    const inProgressCount = state.sessions.filter((s) => s.status === 'in_progress').length;

    return {
      totalStudents: state.students.length,
      activeSubjectCount: activeSubjects.length,
      totalSubjects: state.subjects.length,
      avgScore,
      passRate,
      passedCount,
      gradedCount: gradedSessions.length,
      pendingEssayCount,
      finishedCount: finishedSessions.length,
      totalViolations,
      lockedCount,
      inProgressCount,
    };
  }, [state]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Ringkasan Pelaksanaan Ujian</h2>
        <p className="text-xs text-slate-500 mt-1">
          {state.schoolProfile.schoolName} · Tahun Ajaran {state.schoolProfile.academicYear} · KKM {state.schoolProfile.kkm}
        </p>
      </div>

      {syncError && state.syncQueue.length > 0 && (
        <div className="neu-card-sm p-4 border border-amber-300/80 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span className="neu-icon-tile w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-amber-700" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-bold text-amber-900">
                {state.syncQueue.length} Antrean Sinkronisasi Tertahan
              </div>
              <p className="text-xs text-slate-600 break-words">
                {syncError}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('database')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cbt-btn-primary rounded-full whitespace-nowrap shrink-0"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Lihat &amp; Perbaiki di Database</span>
          </button>
        </div>
      )}

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="neu-card-sm p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Peserta Terdaftar</span>
            <span className="neu-icon-tile w-8 h-8 rounded-xl inline-flex items-center justify-center">
              <Users className="w-4 h-4 cbt-text-primary" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-800">
            {stats.totalStudents}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.inProgressCount} sedang mengerjakan ujian
          </div>
        </div>

        <div className="neu-card-sm p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Daftar Ujian Aktif</span>
            <span className="neu-icon-tile w-8 h-8 rounded-xl inline-flex items-center justify-center">
              <BookOpen className="w-4 h-4 cbt-text-primary" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-800">
            {stats.activeSubjectCount}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {stats.totalSubjects}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {state.questions.length} total butir soal tersimpan
          </div>
        </div>

        <div className="neu-card-sm p-5 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <TrendingUp className="w-3.5 h-3.5 cbt-text-primary" />
              <span>Rata-Rata Nilai</span>
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-800">
              {stats.gradedCount > 0 ? stats.avgScore.toFixed(1) : '—'}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {stats.passedCount}/{stats.gradedCount} Lulus KKM
              {stats.pendingEssayCount > 0
                ? ` · ${stats.pendingEssayCount} tunggu koreksi essay`
                : ''}
            </div>
          </div>
          <NeuProgressRing
            percent={stats.passRate}
            size={74}
            sublabel="Lulus"
          />
        </div>

        <div className="neu-card-sm p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Pelanggaran Siswa</span>
            <span className="neu-icon-tile w-8 h-8 rounded-xl inline-flex items-center justify-center">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
            </span>
          </div>
          <div
            className={`mt-3 text-2xl font-bold font-mono tabular-nums ${
              stats.totalViolations > 0 ? 'text-rose-700' : 'text-slate-800'
            }`}
          >
            {stats.totalViolations}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.lockedCount} peserta terkunci otomatis
          </div>
        </div>
      </div>

      {/* Active Subjects Summary Table */}
      <div className="neu-card overflow-hidden">
        <div className="px-6 py-4 border-b neu-divider flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Status Mata Pelajaran & Partisipasi
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantauan jumlah soal, durasi, dan peserta per mata pelajaran.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('subjects')}
            className="px-3.5 py-1.5 text-xs font-semibold neu-btn rounded-full cbt-text-primary whitespace-nowrap"
          >
            Kelola Jadwal
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse neu-table">
            <thead>
              <tr className="text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Kode</th>
                <th className="py-3 px-4">Mata Pelajaran</th>
                <th className="py-3 px-4 text-right">Durasi</th>
                <th className="py-3 px-4 text-right">Jumlah Soal</th>
                <th className="py-3 px-4 text-right">Peserta Sesi</th>
                <th className="py-3 px-6">Status</th>
              </tr>
            </thead>
            <tbody className="text-xs">
              {state.subjects.map((sub) => {
                const qCount = state.questions.filter((q) => q.subjectId === sub.id).length;
                const sesCount = state.sessions.filter((s) => s.subjectId === sub.id).length;
                return (
                  <tr key={sub.id}>
                    <td className="py-3 px-6 font-mono font-semibold text-slate-700">
                      {sub.code}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">{sub.name}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {sub.durationMinutes} mnt
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {qCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {sesCount}
                    </td>
                    <td className="py-3 px-6">
                      <span
                        className={`font-semibold ${
                          sub.isActive ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {sub.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Violations / Locked Sessions */}
      <div className="neu-card overflow-hidden">
        <div className="px-6 py-4 border-b neu-divider flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Log Sesi & Pelanggaran Terbaru
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Jika ada peserta terkunci karena kendala jaringan atau 3x pelanggaran, gunakan menu Rekap Nilai untuk membuka kunci.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('recap')}
            className="px-3.5 py-1.5 text-xs font-semibold neu-btn rounded-full cbt-text-primary whitespace-nowrap"
          >
            Buka Rekap & Reset
          </button>
        </div>

        {state.sessions.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Belum ada peserta yang memulai sesi ujian saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse neu-table">
              <thead>
                <tr className="text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">No. Peserta</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4 text-right">Pelanggaran</th>
                  <th className="py-3 px-4 text-right">Nilai</th>
                  <th className="py-3 px-6">Status</th>
                </tr>
              </thead>
              <tbody className="text-xs">
                {state.sessions.slice(0, 8).map((ses) => {
                  const essayStatus = getSessionEssayStatus(
                    ses,
                    state.questions.filter((q) => q.subjectId === ses.subjectId)
                  );
                  const pendingEssay =
                    ses.status !== 'in_progress' && essayStatus.needsManualGrading;

                  return (
                    <tr key={ses.id}>
                      <td className="py-3 px-6 font-mono font-semibold text-slate-800">
                        {ses.participantNumber}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">
                        {ses.studentName}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{ses.className}</td>
                      <td className="py-3 px-4 text-slate-700">{ses.subjectName}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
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
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-800">
                        {pendingEssay
                          ? `PG ${essayStatus.pgScore}/${essayStatus.pgMaxScore}`
                          : ses.status === 'in_progress'
                            ? `${essayStatus.percentage.toFixed(1)}*`
                            : essayStatus.percentage.toFixed(1)}
                      </td>
                      <td className="py-3 px-6">
                        <span
                          className={`font-semibold ${
                            ses.status === 'in_progress'
                              ? 'text-blue-700'
                              : pendingEssay
                                ? 'text-amber-700'
                                : ses.status === 'locked'
                                  ? 'text-rose-700'
                                  : 'text-emerald-700'
                          }`}
                        >
                          {ses.status === 'in_progress'
                            ? 'Sedang Ujian'
                            : pendingEssay
                              ? 'Menunggu Essay'
                              : ses.status === 'locked'
                                ? 'Terkunci'
                                : 'Selesai'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

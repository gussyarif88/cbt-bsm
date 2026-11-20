import React, { useMemo } from 'react';
import { BookOpen, ShieldAlert, TrendingUp, Users } from 'lucide-react';
import { useCbt } from '../../context/CbtContext';

interface AdminOverviewTabProps {
  onNavigateTab: (
    tab: 'overview' | 'students' | 'subjects' | 'questions' | 'recap' | 'profile' | 'database'
  ) => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({ onNavigateTab }) => {
  const { state } = useCbt();

  const stats = useMemo(() => {
    const activeSubjects = state.subjects.filter((s) => s.isActive);
    const finishedSessions = state.sessions.filter((s) => s.status !== 'in_progress');
    const avgScore =
      finishedSessions.length > 0
        ? finishedSessions.reduce((sum, s) => sum + s.percentage, 0) /
          finishedSessions.length
        : 0;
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
      finishedCount: finishedSessions.length,
      totalViolations,
      lockedCount,
      inProgressCount,
    };
  }, [state]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Ringkasan Pelaksanaan Ujian</h2>
        <p className="text-xs text-slate-500 mt-1">
          {state.schoolProfile.schoolName} · Tahun Ajaran {state.schoolProfile.academicYear} · KKM {state.schoolProfile.kkm}
        </p>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Peserta Terdaftar</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {stats.totalStudents}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.inProgressCount} sedang mengerjakan ujian
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Daftar Ujian Aktif</span>
            <BookOpen className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900">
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

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Rata-Rata Nilai Ujian</span>
            <TrendingUp className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {stats.finishedCount > 0 ? stats.avgScore.toFixed(1) : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Dari {stats.finishedCount} sesi yang selesai
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Pelanggaran Siswa</span>
            <ShieldAlert className="w-4 h-4 text-rose-500" />
          </div>
          <div
            className={`mt-3 text-2xl font-bold font-mono tabular-nums ${
              stats.totalViolations > 0 ? 'text-rose-700' : 'text-slate-900'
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
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Status Mata Pelajaran & Partisipasi
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantauan jumlah soal, durasi, dan peserta per mata pelajaran.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('subjects')}
            className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
          >
            Kelola Jadwal
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Kode</th>
                <th className="py-3 px-4">Mata Pelajaran</th>
                <th className="py-3 px-4 text-right">Durasi</th>
                <th className="py-3 px-4 text-right">Jumlah Soal</th>
                <th className="py-3 px-4 text-right">Peserta Sesi</th>
                <th className="py-3 px-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {state.subjects.map((sub) => {
                const qCount = state.questions.filter((q) => q.subjectId === sub.id).length;
                const sesCount = state.sessions.filter((s) => s.subjectId === sub.id).length;
                return (
                  <tr key={sub.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono font-semibold text-slate-700">
                      {sub.code}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{sub.name}</td>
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
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Log Sesi & Pelanggaran Terbaru
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Jika ada peserta terkunci karena kendala jaringan atau 3x pelanggaran, gunakan menu Rekap Nilai untuk membuka kunci.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('recap')}
            className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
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
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">No. Peserta</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4 text-right">Pelanggaran</th>
                  <th className="py-3 px-4 text-right">Nilai</th>
                  <th className="py-3 px-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {state.sessions.slice(0, 8).map((ses) => (
                  <tr key={ses.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono font-semibold text-slate-800">
                      {ses.participantNumber}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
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
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {ses.status === 'in_progress' ? '—' : ses.percentage.toFixed(1)}
                    </td>
                    <td className="py-3 px-6">
                      <span
                        className={`font-semibold ${
                          ses.status === 'locked'
                            ? 'text-rose-700'
                            : ses.status === 'submitted'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {ses.status === 'locked'
                          ? 'Terkunci'
                          : ses.status === 'submitted'
                            ? 'Selesai'
                            : 'Sedang Ujian'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

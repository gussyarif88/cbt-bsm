import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, RotateCcw, Search } from 'lucide-react';
import { useCbt } from '../../context/CbtContext';
import {
  exportExamRecapExcel,
  exportOfficialPdfReport,
} from '../../lib/exportUtils';

export const AdminRecapTab: React.FC = () => {
  const { state, resetStudentSession } = useCbt();
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'submitted' | 'locked' | 'in_progress'>('ALL');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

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

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.sessions.filter((ses) => {
      if (subjectFilter !== 'ALL' && ses.subjectId !== subjectFilter) return false;
      if (classFilter !== 'ALL' && ses.className.trim() !== classFilter) return false;
      if (statusFilter !== 'ALL' && ses.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ses.participantNumber.toLowerCase().includes(q) ||
        ses.studentName.toLowerCase().includes(q) ||
        ses.className.toLowerCase().includes(q)
      );
    });
  }, [state.sessions, subjectFilter, classFilter, statusFilter, search]);

  const handleReset = (sessionId: string, studentName: string) => {
    resetStudentSession(sessionId);
    setFeedback(
      `Status ujian ${studentName} telah dibuka kuncinya & direset. Peserta dapat mengikuti ujian ulang/susulan.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Rekap Nilai, Laporan & Reset Peserta
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Filter hasil ujian per mata pelajaran atau kelas, ekspor Excel/PDF resmi, atau buka kunci peserta yang mengalami kendala teknis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const subjectLabel = selectedSubject ? selectedSubject.code : 'Semua_Mapel';
              const fullLabel =
                classFilter !== 'ALL' ? `${subjectLabel}_${classFilter}` : subjectLabel;
              exportExamRecapExcel(
                filteredSessions,
                state.schoolProfile,
                fullLabel
              );
            }}
            disabled={filteredSessions.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap"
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
                classFilter
              )
            }
            disabled={filteredSessions.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Cetak Laporan Resmi PDF</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800">
          {feedback}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama / no. peserta..."
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white w-48"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter Mata Pelajaran"
            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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
            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="ALL">Semua Kelas</option>
            {classList.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'submitted', label: 'Selesai' },
                { id: 'in_progress', label: 'Berlangsung' },
                { id: 'locked', label: 'Terkunci' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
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
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredSessions.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Belum ada data hasil ujian yang sesuai filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">No. Peserta</th>
                  <th className="py-3 px-4">Nama Peserta</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4 text-right">Nilai</th>
                  <th className="py-3 px-4 text-right">Pelanggaran</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Reset / Buka Kunci</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredSessions.map((ses) => {
                  const passed = ses.percentage >= state.schoolProfile.kkm;
                  return (
                    <tr key={ses.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6 font-mono font-semibold text-slate-800">
                        {ses.participantNumber}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900">
                        {ses.studentName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{ses.className}</td>
                      <td className="py-3.5 px-4 text-slate-700">{ses.subjectName}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold">
                        {ses.status === 'in_progress' ? (
                          <span className="text-slate-400 font-normal">—</span>
                        ) : (
                          <span
                            className={
                              passed ? 'text-emerald-700' : 'text-amber-700'
                            }
                          >
                            {ses.percentage.toFixed(1)}
                          </span>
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
                            ses.status === 'locked'
                              ? 'text-rose-700'
                              : ses.status === 'submitted'
                                ? passed
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                                : 'text-blue-700'
                          }`}
                        >
                          {ses.status === 'locked'
                            ? 'Terkunci (Pelanggaran)'
                            : ses.status === 'submitted'
                              ? passed
                                ? 'Selesai · Lulus'
                                : 'Selesai · Remedial'
                              : 'Sedang Ujian'}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => handleReset(ses.id, ses.studentName)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
                          title="Reset sesi peserta agar dapat mengulang atau melanjutkan ujian susulan"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset Ujian</span>
                        </button>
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

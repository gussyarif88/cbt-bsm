import React, { useMemo, useRef, useState } from 'react';
import { Download, Plus, Search, Trash2, Upload, Users } from 'lucide-react';
import { useCbt } from '../../context/CbtContext';
import {
  downloadStudentTemplateExcel,
  parseStudentsFromExcel,
} from '../../lib/exportUtils';

export const AdminStudentsTab: React.FC = () => {
  const { state, addStudent, bulkAddStudents, deleteStudent } = useCbt();
  const [participantNumber, setParticipantNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [className, setClassName] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const classList = useMemo(() => {
    const unique = new Set(state.students.map((s) => s.className));
    return Array.from(unique).sort();
  }, [state.students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.students.filter((s) => {
      if (classFilter !== 'ALL' && s.className !== classFilter) return false;
      if (!q) return true;
      return (
        s.participantNumber.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
      );
    });
  }, [state.students, classFilter, searchQuery]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!participantNumber.trim() || !fullName.trim()) {
      setFeedback({ type: 'err', text: 'Nomor Peserta dan Nama Lengkap wajib diisi.' });
      return;
    }
    const res = addStudent({
      participantNumber: participantNumber.trim().toUpperCase(),
      fullName: fullName.trim(),
      className: className.trim() || 'Umum',
    });
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error ?? 'Gagal menambah peserta.' });
      return;
    }
    setParticipantNumber('');
    setFullName('');
    setClassName('');
    setFeedback({ type: 'ok', text: 'Peserta baru berhasil ditambahkan ke database lokal.' });
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { students, skipped } = await parseStudentsFromExcel(file);
      if (students.length === 0) {
        setFeedback({
          type: 'err',
          text: 'Tidak ada baris peserta valid ditemukan. Pastikan kolom sesuai template.',
        });
        return;
      }
      const res = bulkAddStudents(students);
      setFeedback({
        type: 'ok',
        text: `Impor selesai: ${res.added} peserta ditambahkan, ${res.duplicates} duplikat dilewati${skipped > 0 ? `, ${skipped} baris kosong` : ''}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca file Excel.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Manajemen Peserta Ujian</h2>
          <p className="text-xs text-slate-500 mt-1">
            Tambah peserta secara manual atau impor massal menggunakan file Excel (.xlsx).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={downloadStudentTemplateExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Template Excel</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleImportExcel}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Impor Excel Peserta</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-xs font-medium ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Manual Add Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-3">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Nomor Peserta
          </label>
          <input
            type="text"
            value={participantNumber}
            onChange={(e) => setParticipantNumber(e.target.value)}
            placeholder="CBT26007"
            className="w-full px-3 py-2 text-xs font-mono uppercase bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Nama Lengkap Siswa
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nama sesuai daftar hadir"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Kelas / Rombel
          </label>
          <input
            type="text"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            placeholder="XII IPA 1"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </div>
      </form>

      {/* Filter + Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor atau nama..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white w-56"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="ALL">Semua Kelas ({state.students.length})</option>
              {classList.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            Menampilkan {filteredStudents.length} dari {state.students.length} peserta
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Users className="w-7 h-7 text-slate-300 mx-auto" />
            <div className="text-xs font-medium text-slate-600">
              Tidak ada peserta yang sesuai filter.
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6 w-12">No</th>
                  <th className="py-3 px-4">Nomor Peserta</th>
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredStudents.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono tabular-nums text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {s.participantNumber}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {s.fullName}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{s.className}</td>
                    <td className="py-3 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => deleteStudent(s.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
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

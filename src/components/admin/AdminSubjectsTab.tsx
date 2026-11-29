import React, { useState } from 'react';
import { Clock, Edit3, Plus, Trash2 } from 'lucide-react';
import { useCbt } from '../../context/CbtContext';
import { Subject } from '../../types/cbt';
import { NeuToggle } from '../NeuControls';

export const AdminSubjectsTab: React.FC = () => {
  const { state, upsertSubject, toggleSubjectActive, deleteSubject } = useCbt();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setDurationMinutes(60);
    setDescription('');
    setIsActive(true);
  };

  const handleEdit = (subject: Subject) => {
    setEditingId(subject.id);
    setCode(subject.code);
    setName(subject.name);
    setDurationMinutes(subject.durationMinutes);
    setDescription(subject.description ?? '');
    setIsActive(subject.isActive);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    upsertSubject({
      id: editingId ?? undefined,
      code,
      name,
      durationMinutes,
      description,
      isActive,
    });
    resetForm();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Jadwal & Durasi Ujian</h2>
        <p className="text-xs text-slate-500 mt-1">
          Atur mata pelajaran, durasi pengerjaan (menit), serta aktif/nonaktifkan jadwal yang tampil di Portal Siswa.
        </p>
      </div>

      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="neu-card p-5 space-y-4"
      >
        <div className="text-xs font-bold text-slate-700">
          {editingId ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran Baru'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Kode Mapel
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="BIN-12"
              className="w-full px-3 py-2 text-xs font-mono uppercase neu-inset rounded-xl text-slate-800"
              required
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Nama Mata Pelajaran
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Bahasa Indonesia"
              className="w-full px-3 py-2 text-xs neu-inset rounded-xl text-slate-800"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Durasi (Menit)
            </label>
            <input
              type="number"
              min={5}
              max={300}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono neu-inset rounded-xl text-slate-800"
              required
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Keterangan Singkat
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Materi pokok ujian..."
              className="w-full px-3 py-2 text-xs neu-inset rounded-xl text-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t neu-divider">
          <div className="inline-flex items-center gap-3 text-xs text-slate-700">
            <NeuToggle
              checked={isActive}
              onChange={() => setIsActive((v) => !v)}
              ariaLabel="Langsung aktifkan ujian ini untuk siswa"
            />
            <span className="font-medium">Langsung aktifkan ujian ini untuk siswa</span>
          </div>

          <div className="flex items-center gap-2.5">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-xs font-semibold neu-btn rounded-full"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold cbt-btn-primary rounded-full"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingId ? 'Simpan Perubahan' : 'Simpan Jadwal Ujian'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Subjects List */}
      <div className="neu-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse neu-table">
            <thead>
              <tr className="text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Kode</th>
                <th className="py-3 px-4">Mata Pelajaran</th>
                <th className="py-3 px-4 text-right">Durasi</th>
                <th className="py-3 px-4 text-right">Butir Soal</th>
                <th className="py-3 px-4">Status Ujian</th>
                <th className="py-3 px-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="text-xs">
              {state.subjects.map((sub) => {
                const qCount = state.questions.filter((q) => q.subjectId === sub.id).length;
                return (
                  <tr key={sub.id}>
                    <td className="py-3.5 px-6 font-mono font-semibold text-slate-800">
                      {sub.code}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{sub.name}</div>
                      {sub.description && (
                        <div className="text-slate-500 mt-0.5 line-clamp-1">
                          {sub.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {sub.durationMinutes} mnt
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {qCount} soal
                    </td>
                    <td className="py-3.5 px-4">
                      <NeuToggle
                        checked={sub.isActive}
                        onChange={() => toggleSubjectActive(sub.id)}
                        ariaLabel={`Aktifkan atau nonaktifkan ${sub.name}`}
                      />
                    </td>
                    <td className="py-3.5 px-6 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleEdit(sub)}
                        className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold neu-btn cbt-text-primary rounded-full"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSubject(sub.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold neu-btn text-rose-600 rounded-full"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
